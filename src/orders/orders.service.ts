import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import {
  MovementType,
  OrderChannel,
  OrderStatus,
  Role,
} from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CheckoutOrderDto } from './dto/checkout-order.dto.js';
import {
  CreateManualOrderDto,
  ManualOrderItemInputDto,
} from './dto/create-manual-order.dto.js';
import { OrderQueryDto } from './dto/order-query.dto.js';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto.js';

function toCents(value: unknown): number {
  return Math.round(Number(value) * 100);
}

function fromCents(cents: number): string {
  return (cents / 100).toFixed(2);
}

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async checkoutFromCart(userId: number, dto: CheckoutOrderDto) {
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { id: true, name: true, phone: true, isActive: true },
      });

      if (!user || !user.isActive) {
        throw new ForbiddenException('User account is not active');
      }

      const cart = await tx.cart.findUnique({
        where: { userId },
        include: { items: true },
      });

      if (!cart || cart.items.length === 0) {
        throw new BadRequestException(
          'Cannot checkout with an empty shopping cart',
        );
      }

      const destination = await this.resolveCheckoutDestination(
        tx,
        userId,
        dto,
      );
      const customerPhone = dto.customerPhone?.trim() || user.phone;

      if (!customerPhone) {
        throw new BadRequestException(
          'A recipient phone number is required for delivery coordination (provide customerPhone or update your profile phone)',
        );
      }

      const sortedItems = [...cart.items]
        .map((i) => ({ productId: i.productId, quantity: i.quantity }))
        .sort((a, b) => a.productId - b.productId);

      const orderNumber = this.generateOrderNumber();
      const { preparedItems, totalCents } = await this.deductAndPrepareItems(
        tx,
        sortedItems,
      );

      // Business Rule #4: Order total reflects strictly product subtotals (zero shipping/delivery fees)
      const order = await tx.order.create({
        data: {
          orderNumber,
          userId,
          channel: OrderChannel.WEB,
          status: OrderStatus.PENDING,
          paymentMethod: dto.paymentMethod,
          customerName: user.name,
          customerPhone,
          shippingAddress: destination.shippingAddress,
          addressReference: destination.addressReference,
          notes: dto.notes,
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
          items: {
            omit: { unitCost: true },
            include: {
              product: {
                select: { id: true, sku: true, name: true, imageUrl: true },
              },
            },
          },
        },
      });

      await tx.inventoryMovement.createMany({
        data: preparedItems.map((line) => ({
          productId: line.productId,
          userId,
          type: MovementType.OUT_ORDER,
          quantity: line.quantity,
          previousStock: line.previousStock,
          newStock: line.newStock,
          reason: `E-commerce checkout (${orderNumber})`,
        })),
      });

      await tx.cartItem.deleteMany({
        where: { cartId: cart.id },
      });

      return order;
    });
  }

  async createManualOrder(staffId: number, dto: CreateManualOrderDto) {
    const consolidatedItems = this.consolidateAndSortItems(dto.items);

    return this.prisma.$transaction(async (tx) => {
      if (dto.userId !== undefined) {
        const customer = await tx.user.findUnique({
          where: { id: dto.userId },
        });
        if (!customer) {
          throw new NotFoundException(`User with ID ${dto.userId} not found`);
        }
      }

      const orderNumber = this.generateOrderNumber();
      const channel = dto.channel ?? OrderChannel.SOCIAL_MEDIA;
      const { preparedItems, totalCents } = await this.deductAndPrepareItems(
        tx,
        consolidatedItems,
      );

      // Business Rule #4: Total reflects strictly product subtotals (outsourced delivery paid directly to courier)
      const order = await tx.order.create({
        data: {
          orderNumber,
          userId: dto.userId ?? null,
          createdById: staffId,
          channel,
          status: OrderStatus.PENDING,
          paymentMethod: dto.paymentMethod,
          customerName: dto.customerName.trim(),
          customerPhone: dto.customerPhone.trim(),
          shippingAddress: dto.shippingAddress.trim(),
          addressReference: dto.addressReference?.trim(),
          notes: dto.notes,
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
          createdBy: { select: { id: true, name: true, role: true } },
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
          userId: staffId,
          type: MovementType.OUT_ORDER,
          quantity: line.quantity,
          previousStock: line.previousStock,
          newStock: line.newStock,
          reason: `Manual ${channel} order (${orderNumber})`,
        })),
      });

      return order;
    });
  }

  findAllQueue(query: OrderQueryDto) {
    return this.prisma.order.findMany({
      where: {
        ...(query.status !== undefined && { status: query.status }),
        ...(query.channel !== undefined && { channel: query.channel }),
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        createdBy: { select: { id: true, name: true, role: true } },
        items: {
          include: {
            product: { select: { id: true, sku: true, name: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  findMyOrders(userId: number) {
    return this.prisma.order.findMany({
      where: { userId },
      include: {
        items: {
          omit: { unitCost: true },
          include: {
            product: {
              select: { id: true, sku: true, name: true, imageUrl: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findByOrderNumber(orderNumber: string) {
    const order = await this.prisma.order.findUnique({
      where: { orderNumber: orderNumber.trim().toUpperCase() },
      include: {
        user: { select: { id: true, name: true, email: true } },
        createdBy: { select: { id: true, name: true, role: true } },
        items: {
          include: {
            product: { select: { id: true, sku: true, name: true } },
          },
        },
      },
    });

    if (!order) {
      throw new NotFoundException(`Order "${orderNumber}" not found`);
    }

    return order;
  }

  async findOneForActor(id: number, actorId: number, actorRole: Role) {
    if (actorRole === Role.CUSTOMER) {
      const order = await this.prisma.order.findFirst({
        where: { id, userId: actorId },
        include: {
          items: {
            omit: { unitCost: true },
            include: {
              product: {
                select: { id: true, sku: true, name: true, imageUrl: true },
              },
            },
          },
        },
      });

      if (!order) {
        throw new NotFoundException(`Order #${id} not found`);
      }

      return order;
    }

    const order = await this.prisma.order.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, name: true, email: true } },
        createdBy: { select: { id: true, name: true, role: true } },
        items: {
          include: {
            product: { select: { id: true, sku: true, name: true } },
          },
        },
      },
    });

    if (!order) {
      throw new NotFoundException(`Order #${id} not found`);
    }

    return order;
  }

  async updateStatus(
    orderId: number,
    dto: UpdateOrderStatusDto,
    staffId: number,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });

      if (!order) {
        throw new NotFoundException(`Order #${orderId} not found`);
      }

      if (order.status === OrderStatus.CANCELLED) {
        throw new ConflictException(
          `Order ${order.orderNumber} is already cancelled and cannot transition to ${dto.status}`,
        );
      }

      if (order.status === OrderStatus.DELIVERED) {
        throw new ConflictException(
          `Order ${order.orderNumber} has already been delivered and cannot change status`,
        );
      }

      if (dto.status === OrderStatus.CANCELLED) {
        await this.restoreOrderStock(tx, order.orderNumber, order.items, staffId);
      }

      const mergedNotes = dto.notes
        ? order.notes
          ? `${order.notes} | [${dto.status}] ${dto.notes}`
          : `[${dto.status}] ${dto.notes}`
        : order.notes;

      return tx.order.update({
        where: { id: orderId },
        data: {
          status: dto.status,
          notes: mergedNotes,
        },
        include: {
          user: { select: { id: true, name: true, email: true } },
          createdBy: { select: { id: true, name: true, role: true } },
          items: {
            include: {
              product: { select: { id: true, sku: true, name: true } },
            },
          },
        },
      });
    });
  }

  async cancelMyPendingOrder(orderId: number, customerId: number) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: { id: orderId, userId: customerId },
        include: { items: true },
      });

      if (!order) {
        throw new NotFoundException(`Order #${orderId} not found`);
      }

      if (order.status !== OrderStatus.PENDING) {
        throw new ConflictException(
          `Only PENDING orders can be self-cancelled. Current status: ${order.status}`,
        );
      }

      await this.restoreOrderStock(
        tx,
        order.orderNumber,
        order.items,
        customerId,
      );

      return tx.order.update({
        where: { id: orderId },
        data: {
          status: OrderStatus.CANCELLED,
          notes: order.notes
            ? `${order.notes} | [CANCELLED] Cancelled by customer`
            : '[CANCELLED] Cancelled by customer',
        },
        include: {
          items: {
            omit: { unitCost: true },
            include: {
              product: {
                select: { id: true, sku: true, name: true, imageUrl: true },
              },
            },
          },
        },
      });
    });
  }

  private async resolveCheckoutDestination(
    tx: Prisma.TransactionClient,
    userId: number,
    dto: CheckoutOrderDto,
  ) {
    if (dto.addressId !== undefined) {
      const saved = await tx.customerAddress.findFirst({
        where: { id: dto.addressId, userId },
      });
      if (!saved) {
        throw new NotFoundException(
          `Saved address #${dto.addressId} not found for your account`,
        );
      }

      const formattedAddress = saved.city
        ? `${saved.addressLine}, ${saved.city}`
        : saved.addressLine;

      return {
        shippingAddress: formattedAddress,
        addressReference: dto.addressReference?.trim() ?? saved.reference,
      };
    }

    if (dto.shippingAddress?.trim()) {
      return {
        shippingAddress: dto.shippingAddress.trim(),
        addressReference: dto.addressReference?.trim(),
      };
    }

    const defaultAddress = await tx.customerAddress.findFirst({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { id: 'desc' }],
    });

    if (!defaultAddress) {
      throw new BadRequestException(
        'A delivery destination is required: provide addressId, shippingAddress, or save a CustomerAddress first',
      );
    }

    return {
      shippingAddress: defaultAddress.city
        ? `${defaultAddress.addressLine}, ${defaultAddress.city}`
        : defaultAddress.addressLine,
      addressReference:
        dto.addressReference?.trim() ?? defaultAddress.reference,
    };
  }

  private async deductAndPrepareItems(
    tx: Prisma.TransactionClient,
    items: Array<{ productId: number; quantity: number }>,
  ) {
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

    for (const item of items) {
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
            `Product "${existing.name}" (SKU: ${existing.sku}) is no longer active`,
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

    return { preparedItems, totalCents };
  }

  private async restoreOrderStock(
    tx: Prisma.TransactionClient,
    orderNumber: string,
    items: Array<{ productId: number; quantity: number }>,
    actorId: number,
  ) {
    const sortedItems = [...items].sort((a, b) => a.productId - b.productId);

    for (const item of sortedItems) {
      const updatedProduct = await tx.product.update({
        where: { id: item.productId },
        data: { stock: { increment: item.quantity } },
      });

      await tx.inventoryMovement.create({
        data: {
          productId: item.productId,
          userId: actorId,
          type: MovementType.RETURN_CANCEL,
          quantity: item.quantity,
          previousStock: updatedProduct.stock - item.quantity,
          newStock: updatedProduct.stock,
          reason: `Stock restored from cancelled order (${orderNumber})`,
        },
      });
    }
  }

  private consolidateAndSortItems(items: ManualOrderItemInputDto[]) {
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

  private generateOrderNumber(): string {
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randomPart = randomBytes(3).toString('hex').toUpperCase();
    return `ORD-${datePart}-${randomPart}`;
  }
}
