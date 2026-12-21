import { Prisma, PrismaClient } from '../generated/prisma/client.js';
import { TransactionStatus } from '../generated/prisma/enums.js';

export type SqlClient = Pick<PrismaClient, '$queryRaw'>;

export interface BalanceRow {
  id: number;
  currency: string;
  balance: Prisma.Decimal;
  available: Prisma.Decimal;
}

export interface AccountTransactionRow {
  id: number;
  accountId: number;
  amount: Prisma.Decimal;
  status: TransactionStatus;
  createdAt: Date;
}

export interface MonthlyStatRow {
  month: string;
  currency: string;
  income: Prisma.Decimal;
  expense: Prisma.Decimal;
  count: number;
}

export function findBalances(
  client: SqlClient,
  accountIds: Prisma.Sql,
): Promise<BalanceRow[]> {
  return client.$queryRaw<BalanceRow[]>(Prisma.sql`
    WITH target AS (${accountIds}),
    entries AS (
      SELECT
        t.account_from AS account_id,
        -t.amount AS delta,
        t.status,
        EXISTS (
          SELECT 1 FROM transactions c
          WHERE c.parent_id = t.id AND c.status IN ('COMPLETED', 'FAILED')
        ) AS resolved
      FROM transactions t
      WHERE t.account_from IN (SELECT id FROM target)
      UNION ALL
      SELECT t.account_to, t.amount, t.status, FALSE
      FROM transactions t
      WHERE t.account_to IN (SELECT id FROM target)
    )
    SELECT
      a.id,
      a.currency,
      COALESCE(SUM(e.delta) FILTER (WHERE e.status = 'COMPLETED'), 0) AS balance,
      COALESCE(SUM(e.delta) FILTER (WHERE e.status = 'COMPLETED'), 0)
        + COALESCE(
          SUM(e.delta) FILTER (
            WHERE e.status = 'HELD' AND e.delta < 0 AND NOT e.resolved
          ),
          0
        ) AS available
    FROM accounts a
    LEFT JOIN entries e ON e.account_id = a.id
    WHERE a.id IN (SELECT id FROM target)
    GROUP BY a.id, a.currency
    ORDER BY a.id
  `);
}

export function findAccountTransactions(
  client: SqlClient,
  accountIds: number[],
  limit: number,
): Promise<AccountTransactionRow[]> {
  return client.$queryRaw<AccountTransactionRow[]>(Prisma.sql`
    SELECT id, account_id AS "accountId", amount, status, created_at AS "createdAt"
    FROM (
      SELECT
        e.*,
        ROW_NUMBER() OVER (
          PARTITION BY e.account_id ORDER BY e.created_at DESC, e.id DESC
        ) AS position
      FROM (
        SELECT id, account_from AS account_id, -amount AS amount, status, created_at
        FROM transactions
        WHERE account_from = ANY(${accountIds}::int[])
        UNION ALL
        SELECT id, account_to, amount, status, created_at
        FROM transactions
        WHERE account_to = ANY(${accountIds}::int[])
      ) e
    ) ranked
    WHERE position <= ${limit}
    ORDER BY account_id, position
  `);
}

export function findMonthlyStats(
  client: SqlClient,
  userId: number,
): Promise<MonthlyStatRow[]> {
  return client.$queryRaw<MonthlyStatRow[]>(Prisma.sql`
    WITH own AS (
      SELECT id FROM accounts WHERE user_id = ${userId}
    ),
    flows AS (
      SELECT
        t.amount,
        t.created_at,
        a.currency,
        COALESCE(t.account_from IN (SELECT id FROM own), FALSE) AS from_own,
        COALESCE(t.account_to IN (SELECT id FROM own), FALSE) AS to_own,
        COALESCE(
          p.account_from = t.account_to
            AND p.account_to = t.account_from
            AND NOT COALESCE(
              g.account_from = p.account_to AND g.account_to = p.account_from,
              FALSE
            ),
          FALSE
        ) AS refund
      FROM transactions t
      JOIN accounts a ON a.id IN (t.account_to, t.account_from)
        AND a.user_id = ${userId}
      LEFT JOIN transactions p ON p.id = t.parent_id
      LEFT JOIN transactions g ON g.id = p.parent_id
      WHERE t.status = 'COMPLETED'
    )
    SELECT
      to_char(date_trunc('month', created_at AT TIME ZONE 'UTC'), 'YYYY-MM') AS month,
      currency,
      COALESCE(SUM(CASE
        WHEN to_own AND NOT refund THEN amount
        WHEN from_own AND refund THEN -amount
      END), 0) AS income,
      COALESCE(SUM(CASE
        WHEN from_own AND NOT refund THEN amount
        WHEN to_own AND refund THEN -amount
      END), 0) AS expense,
      COUNT(*)::int AS count
    FROM flows
    WHERE NOT (from_own AND to_own)
    GROUP BY 1, 2
    ORDER BY 1, 2
  `);
}
