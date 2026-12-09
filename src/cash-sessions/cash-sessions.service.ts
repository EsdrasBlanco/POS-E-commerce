import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CashSessionStatus,
  PaymentMethod,
} from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CloseCashSessionDto } from './dto/close-cash-session.dto.js';
import { OpenCashSessionDto } from './dto/open-cash-session.dto.js';

function toCents(value: unknown): number {
  return Math.round(Number(value) * 100);
}

function fromCents(cents: number): string {
  return (cents / 100).toFixed(2);
}

@Injectable()
export class CashSessionsService {
  constructor(private readonly prisma: PrismaService) {}

  async openSession(dto: OpenCashSessionDto, userId: number) {
    return this.prisma.$transaction(async (tx) => {
      const activeSession = await tx.cashSession.findFirst({
        where: { status: CashSessionStatus.OPEN },
        include: {
          openedBy: { select: { id: true, name: true, role: true } },
        },
      });

      if (activeSession) {
        throw new ConflictException(
          `Cash register session #${activeSession.id} is already open (opened by ${activeSession.openedBy.name}). Close it before opening a new one.`,
        );
      }

      return tx.cashSession.create({
        data: {
          openedById: userId,
          status: CashSessionStatus.OPEN,
          openingAmount: fromCents(toCents(dto.openingAmount)),
          notes: dto.notes,
        },
        include: {
          openedBy: { select: { id: true, name: true, role: true } },
        },
      });
    });
  }

  async getCurrentSession() {
    const session = await this.prisma.cashSession.findFirst({
      where: { status: CashSessionStatus.OPEN },
      include: {
        openedBy: { select: { id: true, name: true, role: true } },
        posSales: {
          select: {
            id: true,
            receiptNumber: true,
            paymentMethod: true,
            total: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!session) {
      throw new NotFoundException('No open cash register session found');
    }

    return {
      ...session,
      summary: this.computeSalesSummary(
        session.openingAmount,
        session.posSales,
      ),
    };
  }

  findAll() {
    return this.prisma.cashSession.findMany({
      include: {
        openedBy: { select: { id: true, name: true, role: true } },
        closedBy: { select: { id: true, name: true, role: true } },
        _count: { select: { posSales: true } },
      },
      orderBy: { openedAt: 'desc' },
    });
  }

  async findOne(id: number) {
    const session = await this.prisma.cashSession.findUnique({
      where: { id },
      include: {
        openedBy: { select: { id: true, name: true, role: true } },
        closedBy: { select: { id: true, name: true, role: true } },
        posSales: {
          include: {
            cashier: { select: { id: true, name: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!session) {
      throw new NotFoundException(`Cash register session #${id} not found`);
    }

    return {
      ...session,
      summary: this.computeSalesSummary(
        session.openingAmount,
        session.posSales,
      ),
    };
  }

  async closeSession(id: number, dto: CloseCashSessionDto, userId: number) {
    return this.prisma.$transaction(async (tx) => {
      const session = await tx.cashSession.findUnique({
        where: { id },
        include: {
          posSales: {
            select: { paymentMethod: true, total: true },
          },
        },
      });

      if (!session) {
        throw new NotFoundException(`Cash register session #${id} not found`);
      }

      if (session.status === CashSessionStatus.CLOSED) {
        throw new ConflictException(
          `Cash register session #${id} is already closed`,
        );
      }

      const summary = this.computeSalesSummary(
        session.openingAmount,
        session.posSales,
      );

      const expectedCashCents = toCents(summary.expectedDrawerCash);
      const closingAmountCents = toCents(dto.closingAmount);
      const differenceCents = closingAmountCents - expectedCashCents;

      const mergedNotes = dto.notes
        ? session.notes
          ? `${session.notes} | Close: ${dto.notes}`
          : dto.notes
        : session.notes;

      const closedSession = await tx.cashSession.update({
        where: { id },
        data: {
          closedById: userId,
          status: CashSessionStatus.CLOSED,
          expectedCash: fromCents(expectedCashCents),
          closingAmount: fromCents(closingAmountCents),
          difference: fromCents(differenceCents),
          closedAt: new Date(),
          notes: mergedNotes,
        },
        include: {
          openedBy: { select: { id: true, name: true, role: true } },
          closedBy: { select: { id: true, name: true, role: true } },
        },
      });

      return {
        session: closedSession,
        reconciliation: {
          ...summary,
          closingAmount: fromCents(closingAmountCents),
          difference: fromCents(differenceCents),
          reconciliationStatus:
            differenceCents === 0
              ? 'BALANCED'
              : differenceCents > 0
                ? 'OVERAGE'
                : 'SHORTAGE',
        },
      };
    });
  }

  private computeSalesSummary(
    openingAmount: unknown,
    sales: Array<{ paymentMethod: PaymentMethod; total: unknown }>,
  ) {
    const openingCents = toCents(openingAmount);
    let cashSalesCents = 0;
    let cardSalesCents = 0;
    let transferQrSalesCents = 0;

    for (const sale of sales) {
      const amountCents = toCents(sale.total);
      if (sale.paymentMethod === PaymentMethod.CASH) {
        cashSalesCents += amountCents;
      } else if (sale.paymentMethod === PaymentMethod.CARD) {
        cardSalesCents += amountCents;
      } else if (sale.paymentMethod === PaymentMethod.TRANSFER_QR) {
        transferQrSalesCents += amountCents;
      }
    }

    const totalPosRevenueCents =
      cashSalesCents + cardSalesCents + transferQrSalesCents;
    const expectedDrawerCashCents = openingCents + cashSalesCents;

    return {
      salesCount: sales.length,
      openingAmount: fromCents(openingCents),
      cashSalesTotal: fromCents(cashSalesCents),
      cardSalesTotal: fromCents(cardSalesCents),
      transferQrSalesTotal: fromCents(transferQrSalesCents),
      totalPosRevenue: fromCents(totalPosRevenueCents),
      expectedDrawerCash: fromCents(expectedDrawerCashCents),
    };
  }
}
