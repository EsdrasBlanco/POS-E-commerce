import { ConflictException } from '@nestjs/common';
import {
  MovementType,
  OrderChannel,
  OrderStatus,
} from '../generated/prisma/enums.js';
import { OrdersService } from './orders.service.js';

describe('OrdersService', () => {
  it('calculates strictly product-only order total (excluding shipping) and logs OUT_ORDER', async () => {
    let createdOrderTotal = '';
    const loggedMovements: Array<{ type: string; quantity: number }> = [];

    const mockTx = {
      user: {
        findUnique: async () => ({
          id: 10,
          name: 'Sofia',
          phone: '+1555000111',
          isActive: true,
        }),
      },
      cart: {
        findUnique: async () => ({
          id: 3,
          userId: 10,
          items: [{ productId: 1, quantity: 2 }],
        }),
      },
      customerAddress: {
        findFirst: async () => ({
          id: 1,
          userId: 10,
          addressLine: '123 Main St',
          city: 'Austin',
          reference: 'Front gate',
        }),
      },
      product: {
        updateMany: async () => ({ count: 1 }),
        findUniqueOrThrow: async () => ({
          id: 1,
          sku: 'ELEC-001',
          name: 'Headphones',
          costPrice: '28.00',
          salePrice: '59.99',
          stock: 8,
        }),
      },
      order: {
        create: async ({ data }: { data: { total: string } }) => {
          createdOrderTotal = data.total;
          return {
            id: 99,
            orderNumber: 'ORD-TEST-001',
            channel: OrderChannel.WEB,
            status: OrderStatus.PENDING,
            total: data.total,
            items: [],
          };
        },
      },
      inventoryMovement: {
        createMany: async ({
          data,
        }: {
          data: Array<{ type: string; quantity: number }>;
        }) => {
          loggedMovements.push(...data);
          return { count: data.length };
        },
      },
      cartItem: {
        deleteMany: async () => ({ count: 1 }),
      },
    };

    const mockPrisma = {
      $transaction: async <T>(fn: (tx: typeof mockTx) => Promise<T>) =>
        fn(mockTx),
    };

    const service = new OrdersService(mockPrisma as never);
    await service.checkoutFromCart(10, { addressId: 1 });

    // 2 units * 59.99 = 119.98 (strictly product prices only, zero shipping)
    expect(createdOrderTotal).toBe('119.98');
    expect(loggedMovements).toEqual([
      expect.objectContaining({ type: MovementType.OUT_ORDER, quantity: 2 }),
    ]);
  });

  it('rejects checkout with ConflictException when concurrent POS sale leaves insufficient stock', async () => {
    const mockTx = {
      user: {
        findUnique: async () => ({
          id: 10,
          name: 'Sofia',
          phone: '+1555000111',
          isActive: true,
        }),
      },
      cart: {
        findUnique: async () => ({
          id: 3,
          userId: 10,
          items: [{ productId: 1, quantity: 2 }],
        }),
      },
      customerAddress: {
        findFirst: async () => ({
          id: 1,
          userId: 10,
          addressLine: '123 Main St',
          city: 'Austin',
          reference: null,
        }),
      },
      product: {
        updateMany: async () => ({ count: 0 }),
        findUnique: async () => ({
          id: 1,
          sku: 'ELEC-001',
          name: 'Headphones',
          isActive: true,
          stock: 0,
        }),
      },
    };

    const mockPrisma = {
      $transaction: async <T>(fn: (tx: typeof mockTx) => Promise<T>) =>
        fn(mockTx),
    };

    const service = new OrdersService(mockPrisma as never);
    await expect(
      service.checkoutFromCart(10, { addressId: 1 }),
    ).rejects.toThrow(ConflictException);
  });
});
