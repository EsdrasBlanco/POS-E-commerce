import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CashSessionStatus,
  MovementType,
} from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  CreatePosSaleDto,
  PosSaleItemInputDto,
} from './dto/create-pos-sale.dto.js';
import { PosSaleQueryDto } from './dto/pos-sale-query.dto.js';

function toCents(value: unknown): number {
  return Math.round(Number(value) * 100);
}

function fromCents(cents: number): string {
  return (cents / 100).toFixed(2);
}

@Injectable()
export class PosSalesService {
  constructor(private readonly prisma: PrismaService) {}

  async createSale(dto: CreatePosSaleDto, cashierId: number) {
    const consolidatedItems = this.consolidateAndSortItems(dto.items);

    return this.prisma.$transaction(async (tx) => {
      const openSession = await tx.cashSession.findFirst({
        where: { status: CashSessionStatus.OPEN },
      });

      if (!openSession) {
        throw new BadRequestException(
          'Cannot process a POS sale without an open cash register session. Open a cash session first.',
        );
      }

      const receiptNumber = this.generateReceiptNumber();
      let totalCents = 0;

      const preparedItems: Array<{
        productId: number;
        quantity: number;
        unitCost: string;
        unitPrice: string;
        subtotal: string;
        previousStock: number;
        newStock: number;
      }> = [];

      for (const item of consolidatedItems) {
        const deducted = await tx.product.updateMany({
          where: {
            id: item.productId,
            isActive: true,
            stock: { gte: item.quantity },
          },
          data: {
            stock: { decrement: item.quantity },
          },
        });

        if (deducted.count === 0) {
          const existing = await tx.product.findUnique({
            where: { id: item.productId },
          });

          if (!existing) {
            throw new NotFoundException(
              `Product with ID ${item.productId} not found`,
            );
          }

          if (!existing.isActive) {
            throw new BadRequestException(
              `Product "${existing.name}" (SKU: ${existing.sku}) is inactive and cannot be sold`,
            );
          }

          throw new ConflictException(
            `Insufficient stock for "${existing.name}" (SKU: ${existing.sku}). Available: ${existing.stock}, requested: ${item.quantity}`,
          );
        }

        const updatedProduct = await tx.product.findUniqueOrThrow({
          where: { id: item.productId },
        });

        const unitCostCents = toCents(updatedProduct.costPrice);
        const unitPriceCents = toCents(updatedProduct.salePrice);
        const subtotalCents = unitPriceCents * item.quantity;
        totalCents += subtotalCents;

        preparedItems.push({
          productId: item.productId,
          quantity: item.quantity,
          unitCost: fromCents(unitCostCents),
          unitPrice: fromCents(unitPriceCents),
          subtotal: fromCents(subtotalCents),
          previousStock: updatedProduct.stock + item.quantity,
          newStock: updatedProduct.stock,
        });
      }

      const sale = await tx.posSale.create({
        data: {
          receiptNumber,
          cashSessionId: openSession.id,
          cashierId,
          paymentMethod: dto.paymentMethod,
          total: fromCents(totalCents),
          items: {
            create: preparedItems.map((line) => ({
              productId: line.productId,
              quantity: line.quantity,
              unitCost: line.unitCost,
              unitPrice: line.unitPrice,
              subtotal: line.subtotal,
            })),
          },
        },
        include: {
          cashier: { select: { id: true, name: true, role: true } },
          items: {
            include: {
              product: { select: { id: true, sku: true, name: true } },
            },
          },
        },
      });

      await tx.inventoryMovement.createMany({
        data: preparedItems.map((line) => ({
          productId: line.productId,
          userId: cashierId,
          type: MovementType.OUT_POS,
          quantity: line.quantity,
          previousStock: line.previousStock,
          newStock: line.newStock,
          reason: `POS counter sale (${receiptNumber})`,
        })),
      });

      return sale;
    });
  }

  findAll(query: PosSaleQueryDto) {
    return this.prisma.posSale.findMany({
      where: {
        ...(query.cashSessionId !== undefined && {
          cashSessionId: query.cashSessionId,
        }),
      },
      include: {
        cashier: { select: { id: true, name: true } },
        items: {
          include: {
            product: { select: { id: true, sku: true, name: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findByReceiptNumber(receiptNumber: string) {
    const sale = await this.prisma.posSale.findUnique({
      where: { receiptNumber: receiptNumber.trim().toUpperCase() },
      include: {
        cashier: { select: { id: true, name: true } },
        cashSession: { select: { id: true, status: true, openedAt: true } },
        items: {
          include: {
            product: { select: { id: true, sku: true, name: true } },
          },
        },
      },
    });

    if (!sale) {
      throw new NotFoundException(
        `POS sale with receipt "${receiptNumber}" not found`,
      );
    }

    return sale;
  }

  async findOne(id: number) {
    const sale = await this.prisma.posSale.findUnique({
      where: { id },
      include: {
        cashier: { select: { id: true, name: true } },
        cashSession: { select: { id: true, status: true, openedAt: true } },
        items: {
          include: {
            product: { select: { id: true, sku: true, name: true } },
          },
        },
      },
    });

    if (!sale) {
      throw new NotFoundException(`POS sale #${id} not found`);
    }

    return sale;
  }

  private consolidateAndSortItems(items: PosSaleItemInputDto[]) {
    const quantityByProduct = new Map<number, number>();
    for (const item of items) {
      quantityByProduct.set(
        item.productId,
        (quantityByProduct.get(item.productId) ?? 0) + item.quantity,
      );
    }

    return Array.from(quantityByProduct.entries())
      .map(([productId, quantity]) => ({ productId, quantity }))
      .sort((a, b) => a.productId - b.productId);
  }

  private generateReceiptNumber(): string {
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randomPart = randomBytes(3).toString('hex').toUpperCase();
    return `POS-${datePart}-${randomPart}`;
  }
}
