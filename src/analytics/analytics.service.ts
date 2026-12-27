import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma, TransactionType } from '../generated/prisma/client.js';
import { DateRangeQueryDto } from './dto/date-range-query.dto.js';
import { CategoryBreakdownQueryDto } from './dto/category-breakdown-query.dto.js';
import { MonthlyQueryDto } from './dto/monthly-query.dto.js';

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  private buildDateWhere(
    userId: string,
    query: DateRangeQueryDto,
  ): Prisma.TransactionWhereInput {
    const dateOnlyPattern = /^\d{4}-\d{2}-\d{2}$/;

    const fromDate = query.from ? new Date(query.from) : undefined;
    const toDate = query.to
      ? new Date(
          dateOnlyPattern.test(query.to)
            ? `${query.to}T23:59:59.999Z`
            : query.to,
        )
      : undefined;

    if (fromDate && toDate && fromDate > toDate) {
      throw new BadRequestException(
        'from date must be before or equal to to date',
      );
    }

    const where: Prisma.TransactionWhereInput = { userId };

    if (fromDate || toDate) {
      where.date = {
        ...(fromDate && { gte: fromDate }),
        ...(toDate && { lte: toDate }),
      };
    }

    return where;
  }

  async getSummary(userId: string, query: DateRangeQueryDto) {
    const where = this.buildDateWhere(userId, query);

    const rows = await this.prisma.transaction.groupBy({
      by: ['type'],
      where,
      _sum: { amount: true },
    });

    const incomeRow = rows.find((r) => r.type === TransactionType.INCOME);
    const expenseRow = rows.find((r) => r.type === TransactionType.EXPENSE);

    const totalIncome = incomeRow?._sum.amount ?? new Prisma.Decimal(0);
    const totalExpenses = expenseRow?._sum.amount ?? new Prisma.Decimal(0);
    const balance = totalIncome.minus(totalExpenses);

    return {
      totalIncome: totalIncome.toFixed(2),
      totalExpenses: totalExpenses.toFixed(2),
      balance: balance.toFixed(2),
    };
  }

  async getByCategory(userId: string, query: CategoryBreakdownQueryDto) {
    const where = this.buildDateWhere(userId, query);

    const groups = await this.prisma.transaction.groupBy({
      by: ['categoryId'],
      where: { ...where, type: query.type ?? TransactionType.EXPENSE },
      _sum: { amount: true },
      _count: { _all: true },
      orderBy: { _sum: { amount: 'desc' } },
    });

    const catIds = groups.map((g) => g.categoryId);
    const cats = await this.prisma.category.findMany({
      where: { id: { in: catIds }, userId },
      select: { id: true, name: true },
    });
    const nameById = new Map(cats.map((c) => [c.id, c.name]));

    const grandTotal = groups.reduce(
      (acc, g) => acc.plus(g._sum.amount ?? 0),
      new Prisma.Decimal(0),
    );

    return groups.map((g) => {
      const total = g._sum.amount ?? new Prisma.Decimal(0);
      const percentage = grandTotal.isZero()
        ? 0
        : total.div(grandTotal).mul(100).toDecimalPlaces(2).toNumber();
      return {
        categoryId: g.categoryId,
        categoryName: nameById.get(g.categoryId) ?? 'Unknown',
        total: total.toFixed(2),
        count: g._count._all,
        percentage,
      };
    });
  }

  async getMonthly(userId: string, query: MonthlyQueryDto) {
    const year = query.year ?? new Date().getUTCFullYear();
    const startOfYear = new Date(Date.UTC(year, 0, 1));
    const startOfNextYear = new Date(Date.UTC(year + 1, 0, 1));

    type MonthlyRow = {
      month: Date;
      type: TransactionType;
      total: Prisma.Decimal | string;
    };

    const rows = await this.prisma.$queryRaw<MonthlyRow[]>`
  SELECT DATE_TRUNC('month', "date") AS month, "type", SUM("amount") AS total
  FROM "Transaction"
  WHERE "userId" = ${userId}
    AND "date" >= ${startOfYear}
    AND "date" < ${startOfNextYear}
  GROUP BY month, "type"
  ORDER BY month ASC
`;

    const byMonth = new Map<
      string,
      { income: Prisma.Decimal; expenses: Prisma.Decimal }
    >();

    for (const row of rows) {
      const key = row.month.toISOString().slice(0, 7); // "2026-12"
      const entry = byMonth.get(key) ?? {
        income: new Prisma.Decimal(0),
        expenses: new Prisma.Decimal(0),
      };

      const amount = new Prisma.Decimal(row.total);
      if (row.type === TransactionType.INCOME) {
        entry.income = entry.income.plus(amount);
      } else {
        entry.expenses = entry.expenses.plus(amount);
      }

      byMonth.set(key, entry);
    }

    return Array.from(byMonth.entries()).map(
      ([month, { income, expenses }]) => ({
        month,
        income: income.toFixed(2),
        expenses: expenses.toFixed(2),
        net: income.minus(expenses).toFixed(2),
      }),
    );
  }
}
