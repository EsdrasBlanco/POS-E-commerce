import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { MovementType } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AdjustStockDto } from './dto/adjust-stock.dto.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { ProductQueryDto } from './dto/product-query.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateProductDto, adminId: number) {
    await this.ensureCategoryExists(dto.categoryId);
    const initialStock = dto.stock ?? 0;

    return this.prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          sku: dto.sku,
          name: dto.name,
          description: dto.description,
          imageUrl: dto.imageUrl,
          costPrice: dto.costPrice,
          salePrice: dto.salePrice,
          stock: initialStock,
          categoryId: dto.categoryId,
          isActive: dto.isActive ?? true,
        },
        include: {
          category: { select: { id: true, name: true } },
        },
      });

      if (initialStock > 0) {
        await tx.inventoryMovement.create({
          data: {
            productId: product.id,
            userId: adminId,
            type: MovementType.IN,
            quantity: initialStock,
            previousStock: 0,
            newStock: initialStock,
            reason: 'Initial inventory load',
          },
        });
      }

      return product;
    });
  }

  findPublicCatalog(query: ProductQueryDto) {
    const searchFilter = this.buildSearchFilter(query.search);

    return this.prisma.product.findMany({
      where: {
        isActive: true,
        stock: { gt: 0 },
        category: { isActive: true },
        ...(query.categoryId !== undefined && { categoryId: query.categoryId }),
        ...searchFilter,
      },
      omit: { costPrice: true },
      include: {
        category: { select: { id: true, name: true } },
      },
      orderBy: { name: 'asc' },
    });
  }

  async findPublicOne(id: number) {
    const product = await this.prisma.product.findFirst({
      where: {
        id,
        isActive: true,
        stock: { gt: 0 },
        category: { isActive: true },
      },
      omit: { costPrice: true },
      include: {
        category: { select: { id: true, name: true } },
      },
    });

    if (!product) {
      throw new NotFoundException(
        'Product not found or currently out of stock',
      );
    }

    return product;
  }

  findStaffInventory(query: ProductQueryDto) {
    const searchFilter = this.buildSearchFilter(query.search);

    return this.prisma.product.findMany({
      where: {
        ...(query.categoryId !== undefined && { categoryId: query.categoryId }),
        ...searchFilter,
      },
      include: {
        category: { select: { id: true, name: true, isActive: true } },
      },
      orderBy: { id: 'asc' },
    });
  }

  async findStaffOne(id: number) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: {
        category: { select: { id: true, name: true, isActive: true } },
      },
    });

    if (!product) {
      throw new NotFoundException(`Product with ID ${id} not found`);
    }

    return product;
  }

  async update(id: number, dto: UpdateProductDto) {
    await this.findStaffOne(id);
    if (dto.categoryId !== undefined) {
      await this.ensureCategoryExists(dto.categoryId);
    }

    return this.prisma.product.update({
      where: { id },
      data: dto,
      include: {
        category: { select: { id: true, name: true } },
      },
    });
  }

  async adjustStock(id: number, dto: AdjustStockDto, adminId: number) {
    if (dto.quantity === 0) {
      throw new BadRequestException('Stock adjustment quantity cannot be zero');
    }

    if (dto.type === MovementType.IN && dto.quantity < 0) {
      throw new BadRequestException(
        'Restock quantity (IN) must be a positive integer',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({ where: { id } });
      if (!product) {
        throw new NotFoundException(`Product with ID ${id} not found`);
      }

      if (dto.quantity < 0) {
        const deduction = Math.abs(dto.quantity);
        const updatedCount = await tx.product.updateMany({
          where: { id, stock: { gte: deduction } },
          data: { stock: { decrement: deduction } },
        });

        if (updatedCount.count === 0) {
          throw new BadRequestException(
            `Insufficient stock for deduction. Current stock: ${product.stock}`,
          );
        }
      } else {
        await tx.product.update({
          where: { id },
          data: { stock: { increment: dto.quantity } },
        });
      }

      const updatedProduct = await tx.product.findUniqueOrThrow({
        where: { id },
        include: {
          category: { select: { id: true, name: true } },
        },
      });

      const previousStock = updatedProduct.stock - dto.quantity;

      const movement = await tx.inventoryMovement.create({
        data: {
          productId: id,
          userId: adminId,
          type: dto.type,
          quantity: Math.abs(dto.quantity),
          previousStock,
          newStock: updatedProduct.stock,
          reason:
            dto.reason ??
            (dto.type === MovementType.IN
              ? 'Manual merchandise restock'
              : 'Manual inventory recount adjustment'),
        },
      });

      return {
        product: updatedProduct,
        movement,
      };
    });
  }

  async getMovements(productId: number) {
    await this.findStaffOne(productId);
    return this.prisma.inventoryMovement.findMany({
      where: { productId },
      include: {
        user: { select: { id: true, name: true, role: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async deactivate(id: number) {
    await this.findStaffOne(id);
    return this.prisma.product.update({
      where: { id },
      data: { isActive: false },
    });
  }

  private async ensureCategoryExists(categoryId: number) {
    const category = await this.prisma.category.findUnique({
      where: { id: categoryId },
    });
    if (!category) {
      throw new NotFoundException(`Category with ID ${categoryId} not found`);
    }
  }

  private buildSearchFilter(search?: string): Prisma.ProductWhereInput {
    const trimmed = search?.trim();
    if (!trimmed) return {};

    return {
      OR: [
        { sku: { contains: trimmed, mode: 'insensitive' } },
        { name: { contains: trimmed, mode: 'insensitive' } },
        { description: { contains: trimmed, mode: 'insensitive' } },
      ],
    };
  }
}
