import { Injectable } from '@nestjs/common';
import { GraphQLError } from 'graphql';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { findBalances } from './wallet.sql.js';

type Tx = Prisma.TransactionClient;

function fail(code: string, message: string): never {
  throw new GraphQLError(message, { extensions: { code } });
}

function checkAmount(amount: Prisma.Decimal) {
  if (amount.lte(0)) {
    fail('BAD_USER_INPUT', 'Amount must be greater than zero');
  }
}

async function getAccount(tx: Tx, id: number) {
  const account = await tx.account.findUnique({ where: { id } });
  return account ?? fail('NOT_FOUND', `Account ${id} not found`);
}

async function lockAndCheck(tx: Tx, id: number, amount: Prisma.Decimal) {
  const rows = await tx.$queryRaw<{ id: number }[]>`
    SELECT id FROM accounts WHERE id = ${id} FOR NO KEY UPDATE
  `;
  if (rows.length === 0) {
    fail('NOT_FOUND', `Account ${id} not found`);
  }
  const [balance] = await findBalances(tx, Prisma.sql`SELECT ${id}::int AS id`);
  if (balance.available.lt(amount)) {
    fail(
      'INSUFFICIENT_FUNDS',
      `Not enough funds: ${balance.available.toFixed(2)} available`,
    );
  }
  return balance;
}

@Injectable()
export class LedgerService {
  constructor(private readonly prisma: PrismaService) {}

  deposit(accountId: number, amount: Prisma.Decimal) {
    checkAmount(amount);
    return this.prisma.$transaction(async (tx) => {
      await getAccount(tx, accountId);
      return tx.transaction.create({
        data: { accountToId: accountId, amount, status: 'COMPLETED' },
      });
    });
  }

  withdraw(accountId: number, amount: Prisma.Decimal) {
    checkAmount(amount);
    return this.prisma.$transaction(async (tx) => {
      await lockAndCheck(tx, accountId, amount);
      return tx.transaction.create({
        data: { accountFromId: accountId, amount, status: 'COMPLETED' },
      });
    });
  }

  transfer(fromId: number, toId: number, amount: Prisma.Decimal) {
    checkAmount(amount);
    if (fromId === toId) {
      fail('BAD_USER_INPUT', 'Cannot transfer to the same account');
    }
    return this.prisma.$transaction(async (tx) => {
      const from = await lockAndCheck(tx, fromId, amount);
      const to = await getAccount(tx, toId);
      if (from.currency !== to.currency) {
        fail(
          'CURRENCY_MISMATCH',
          `Accounts use ${from.currency} and ${to.currency}`,
        );
      }
      return tx.transaction.create({
        data: {
          accountFromId: fromId,
          accountToId: toId,
          amount,
          status: 'COMPLETED',
        },
      });
    });
  }
}
