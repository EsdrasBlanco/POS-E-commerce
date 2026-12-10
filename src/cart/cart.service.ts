import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AddCartItemDto } from './dto/add-cart-item.dto.js';
import { UpdateCartItemDto } from './dto/update-cart-item.dto.js';

function toCents(value: unknown): number {
  return Math.round(Number(value) * 100);
}

function fromCents(cents: number): string {
  return (cents / 100).toFixed(2);
}

@Injectable()
export class CartService {
  constructor(private readonly prisma: PrismaService) {}

  async getCart(userId: number) {
    const cart = await this.prisma.cart.upsert({
      where: { userId },
      update: {},
      create: { userId },
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                sku: true,
                name: true,
                imageUrl: true,
                salePrice: true,
                stock: true,
                isActive: true,
              },
            },
          },
          orderBy: { id: 'asc' },
        },
      },
    });

    let productsTotalCents = 0;
    let totalUnits = 0;

    const enrichedItems = cart.items.map((item) => {
      const unitPriceCents = toCents(item.product.salePrice);
      const lineSubtotalCents = unitPriceCents * item.quantity;
      productsTotalCents += lineSubtotalCents;
      totalUnits += item.quantity;

      return {
        ...item,
        subtotal: fromCents(lineSubtotalCents),
        isStockAvailable:
          item.product.isActive &&
          item.product.stock > 0 &&
          item.product.stock >= item.quantity,
      };
    });

    return {
      id: cart.id,
      userId: cart.userId,
      updatedAt: cart.updatedAt,
      items: enrichedItems,
      summary: {
        distinctItems: enrichedItems.length,
        totalUnits,
        productsTotal: fromCents(productsTotalCents),
      },
    };
  }

  async addItem(userId: number, dto: AddCartItemDto) {
    await this.prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({
        where: { id: dto.productId },
      });

      if (!product || !product.isActive) {
        throw new NotFoundException('Product not found or currently unavailable');
      }

      if (product.stock <= 0) {
        throw new ConflictException(
          `Product "${product.name}" is out of stock and cannot be purchased`,
        );
      }

      const cart = await tx.cart.upsert({
        where: { userId },
        update: {},
        create: { userId },
      });

      const existingItem = await tx.cartItem.findUnique({
        where: {
          cartId_productId: {
            cartId: cart.id,
            productId: dto.productId,
          },
        },
      });

      const targetQuantity = (existingItem?.quantity ?? 0) + dto.quantity;

      if (targetQuantity > product.stock) {
        throw new ConflictException(
          `Requested quantity (${targetQuantity}) exceeds available stock (${product.stock}) for "${product.name}"`,
        );
      }

      await tx.cartItem.upsert({
        where: {
          cartId_productId: {
            cartId: cart.id,
            productId: dto.productId,
          },
        },
        update: { quantity: targetQuantity },
        create: {
          cartId: cart.id,
          productId: dto.productId,
          quantity: dto.quantity,
        },
      });
    });

    return this.getCart(userId);
  }

  async updateItemQuantity(
    userId: number,
    productId: number,
    dto: UpdateCartItemDto,
  ) {
    await this.prisma.$transaction(async (tx) => {
      const cart = await tx.cart.findUnique({ where: { userId } });
      if (!cart) {
        throw new NotFoundException('Shopping cart not found');
      }

      const existingItem = await tx.cartItem.findUnique({
        where: {
          cartId_productId: {
            cartId: cart.id,
            productId,
          },
        },
      });

      if (!existingItem) {
        throw new NotFoundException('Product is not in your shopping cart');
      }

      const product = await tx.product.findUnique({
        where: { id: productId },
      });

      if (!product || !product.isActive) {
        throw new BadRequestException(
          'Product is no longer active; please remove it from your cart',
        );
      }

      if (product.stock <= 0 || dto.quantity > product.stock) {
        throw new ConflictException(
          `Insufficient stock for "${product.name}". Available: ${product.stock}`,
        );
      }

      await tx.cartItem.update({
        where: { id: existingItem.id },
        data: { quantity: dto.quantity },
      });
    });

    return this.getCart(userId);
  }

  async removeItem(userId: number, productId: number) {
    const cart = await this.prisma.cart.findUnique({ where: { userId } });
    if (!cart) {
      throw new NotFoundException('Shopping cart not found');
    }

    const deleted = await this.prisma.cartItem.deleteMany({
      where: { cartId: cart.id, productId },
    });

    if (deleted.count === 0) {
      throw new NotFoundException('Product is not in your shopping cart');
    }

    return this.getCart(userId);
  }

  async clearCart(userId: number) {
    const cart = await this.prisma.cart.findUnique({ where: { userId } });
    if (cart) {
      await this.prisma.cartItem.deleteMany({
        where: { cartId: cart.id },
      });
    }
    return this.getCart(userId);
  }
}
