import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { CreateTransactionDto } from './dto/create-transaction.dto.js';
import { UpdateTransactionDto } from './dto/update-transaction.dto.js';
import { QueryTransactionDto } from './dto/query-transaction.dto.js';

@Injectable()
export class TransactionsService {
  private readonly transactionSelect = {
    id: true,
    amount: true,
    type: true,
    description: true,
    date: true,
    category: {
      select: {
        id: true,
        name: true,
      },
    },
    createdAt: true,
    updatedAt: true,
  } as const;

  constructor(private readonly prisma: PrismaService) {}

  private async ensureCategoryOwnership(userId: string, categoryId: string) {
    const category = await this.prisma.category.findFirst({
      where: { id: categoryId, userId },
      select: { id: true },
    });

    if (!category) {
      throw new NotFoundException('Category not found');
    }
  }

  async createTransaction(userId: string, data: CreateTransactionDto) {
    await this.ensureCategoryOwnership(userId, data.categoryId);
    return this.prisma.transaction.create({
      data: {
        userId,
        amount: data.amount,
        categoryId: data.categoryId,
        type: data.type,
        date: new Date(data.date),
        description: data.description,
      },
      select: this.transactionSelect,
    });
  }

  async updateTransaction(
    userId: string,
    transactionId: string,
    data: UpdateTransactionDto,
  ) {
    if (data.categoryId !== undefined) {
      await this.ensureCategoryOwnership(userId, data.categoryId);
    }

    try {
      return await this.prisma.transaction.update({
        where: { userId, id: transactionId },
        data: {
          amount: data.amount,
          type: data.type,
          date: data.date !== undefined ? new Date(data.date) : undefined,
          description: data.description,
          categoryId: data.categoryId,
        },
        select: this.transactionSelect,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException('Transaction not found');
      }
      throw error;
    }
  }

 async findAll(userId: string, query: QueryTransactionDto) {
  const dateOnlyPattern = /^\d{4}-\d{2}-\d{2}$/;

  // 1. Parse date bounds (extend bare YYYY-MM-DD end dates to end-of-day UTC)
  const fromDate = query.from ? new Date(query.from) : undefined;
  const toDate = query.to
    ? new Date(
        dateOnlyPattern.test(query.to)
          ? `${query.to}T23:59:59.999Z`
          : query.to,
      )
    : undefined;

  // 2. Reject inverted date ranges before touching the DB
  if (fromDate && toDate && fromDate > toDate) {
    throw new BadRequestException(
      'from date must be before or equal to to date',
    );
  }

  // 3. Build `where` incrementally so every filter works independently or together
  const where: Prisma.TransactionWhereInput = { userId };

  if (query.type !== undefined) {
    where.type = query.type;
  }

  if (query.categoryId !== undefined) {
    where.categoryId = query.categoryId;
  }

  if (fromDate || toDate) {
    where.date = {
      ...(fromDate && { gte: fromDate }),
      ...(toDate && { lte: toDate }),
    };
  }

  // 4. Sorting (explicit mapping keeps TypeScript strict typing happy)
  const sortBy = query.sortBy ?? 'date';
  const sortOrder = query.sortOrder ?? 'desc';
  const primaryOrder: Prisma.TransactionOrderByWithRelationInput =
    sortBy === 'amount'
      ? { amount: sortOrder }
      : sortBy === 'createdAt'
        ? { createdAt: sortOrder }
        : { date: sortOrder };

  // 5. Offset pagination math: page 1 -> skip 0, page 2 -> skip limit, etc.
  const skip = (query.page - 1) * query.limit;

  // 6. Run page fetch + total count in one DB transaction
  const [data, total] = await this.prisma.$transaction([
    this.prisma.transaction.findMany({
      where,
      orderBy: [primaryOrder, { id: 'desc' }],
      skip,
      take: query.limit,
      select: this.transactionSelect,
    }),
    this.prisma.transaction.count({ where }),
  ]);

  return {
    data,
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}

  async findOne(userId: string, id: string) {
    const transaction = await this.prisma.transaction.findFirst({
      where: { userId, id },
      select: this.transactionSelect,
    });

    if (!transaction) {
      throw new NotFoundException('Transaction not found');
    }

    return transaction;
  }

  async remove(userId: string, id: string) {
    try {
      await this.prisma.transaction.delete({
        where: { userId, id },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException('Transaction not found');
      }
      throw error;
    }
  }
}
