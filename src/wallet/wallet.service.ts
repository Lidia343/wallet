import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  AccountTransactionRow,
  findAccountTransactions,
  findBalances,
  findMonthlyStats,
} from './wallet.sql.js';

@Injectable()
export class WalletService {
  constructor(private readonly prisma: PrismaService) {}

  findUser(name: string) {
    return this.prisma.user.findUnique({ where: { name } });
  }

  accounts(userId: number) {
    return findBalances(
      this.prisma,
      Prisma.sql`SELECT id FROM accounts WHERE user_id = ${userId}`,
    );
  }

  monthlyStats(userId: number) {
    return findMonthlyStats(this.prisma, userId);
  }

  async transactions(accountIds: readonly number[], limit: number) {
    const rows = await findAccountTransactions(
      this.prisma,
      [...accountIds],
      limit,
    );
    const grouped = new Map<number, AccountTransactionRow[]>();
    for (const row of rows) {
      grouped.set(row.accountId, [...(grouped.get(row.accountId) ?? []), row]);
    }
    return accountIds.map((id) => grouped.get(id) ?? []);
  }
}
