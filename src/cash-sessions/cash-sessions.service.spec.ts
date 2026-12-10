import { ConflictException } from '@nestjs/common';
import {
  CashSessionStatus,
  PaymentMethod,
} from '../generated/prisma/enums.js';
import { CashSessionsService } from './cash-sessions.service.js';

describe('CashSessionsService', () => {
  it('excludes CARD and TRANSFER_QR sales from physical expectedDrawerCash during shift close', async () => {
    const mockTx = {
      cashSession: {
        findUnique: async () => ({
          id: 1,
          status: CashSessionStatus.OPEN,
          openingAmount: '100.00',
          notes: null,
          posSales: [
            { paymentMethod: PaymentMethod.CASH, total: '200.00' },
            { paymentMethod: PaymentMethod.CARD, total: '80.00' },
            { paymentMethod: PaymentMethod.TRANSFER_QR, total: '150.00' },
          ],
        }),
        update: async ({ data }: { data: Record<string, unknown> }) => ({
          id: 1,
          ...data,
        }),
      },
    };

    const mockPrisma = {
      $transaction: async <T>(fn: (tx: typeof mockTx) => Promise<T>) =>
        fn(mockTx),
    };

    const service = new CashSessionsService(mockPrisma as never);
    const result = await service.closeSession(
      1,
      { closingAmount: 300 },
      2,
    );

    expect(result.reconciliation.expectedDrawerCash).toBe('300.00');
    expect(result.reconciliation.totalPosRevenue).toBe('430.00');
    expect(result.reconciliation.difference).toBe('0.00');
    expect(result.reconciliation.reconciliationStatus).toBe('BALANCED');
  });

  it('prevents opening a second cash session when one is already OPEN', async () => {
    const mockTx = {
      cashSession: {
        findFirst: async () => ({
          id: 5,
          status: CashSessionStatus.OPEN,
          openedBy: { id: 2, name: 'Marcus', role: 'CASHIER' },
        }),
      },
    };

    const mockPrisma = {
      $transaction: async <T>(fn: (tx: typeof mockTx) => Promise<T>) =>
        fn(mockTx),
    };

    const service = new CashSessionsService(mockPrisma as never);
    await expect(
      service.openSession({ openingAmount: 100 }, 2),
    ).rejects.toThrow(ConflictException);
  });
});
