# Wallet

Small multi-currency wallet backend: NestJS, Prisma, PostgreSQL, GraphQL.

## Running it

```bash
docker compose up --build
```

`make up` does the same, but removes the old containers and volumes first.

What starts: Postgres 19, a `migrate` job that applies the migrations and exits, two `app` replicas (they wait for the job), and nginx on http://localhost:3000 in front of them. The GraphQL endpoint is `/graphql`.

`GET /health` also returns the container name, so you can see both replicas answering:

```bash
for i in 1 2 3 4; do curl -s localhost:3000/health; echo; done
```

## API

Amounts are a `Decimal` scalar. You get a string back (`"2500.10"`), and you can send either a string or a number, as long as it has no more than two decimals.

```graphql
type Query {
  user(name: String!): User
}

type User {
  id: Int!
  name: String!
  accounts: [Account!]!
  monthlyStats: [MonthlyStat!]!
}

type Account {
  id: Int!
  currency: String!
  balance: Decimal!
  available: Decimal!
  transactions(limit: Int = 100): [AccountTransaction!]!
}

type Mutation {
  deposit(accountId: Int!, amount: Decimal!): Transaction!
  withdraw(accountId: Int!, amount: Decimal!): Transaction!
  transfer(fromAccountId: Int!, toAccountId: Int!, amount: Decimal!): Transaction!
}
```

A few things to know:

- `AccountTransaction.amount` is signed from the account's side, so money going out is negative.
- `monthlyStats` has an extra `currency` field. There's one row per month and currency because amounts in different currencies can't be added up.
- Errors have a code in `extensions.code`: `BAD_USER_INPUT`, `NOT_FOUND`, `INSUFFICIENT_FUNDS` or `CURRENCY_MISMATCH`.
- How balance, available and the monthly numbers are calculated is in [DECISIONS.md](DECISIONS.md).

```bash
curl -s localhost:3000/graphql -H 'content-type: application/json' -d '{
  "query": "mutation { deposit(accountId: 101, amount: \"25.50\") { id amount status } }"
}'

curl -s localhost:3000/graphql -H 'content-type: application/json' -d '{
  "query": "mutation { transfer(fromAccountId: 101, toAccountId: 102, amount: 10) { id } }"
}'
```

## Query results

I ran this on a fresh database for Alice, Bob and Charlie. It's the query from the task with `currency` added to `monthlyStats`. Months are in UTC.

```graphql
query {
  user(name: "<name>") {
    name
    accounts {
      currency
      balance
      available
      transactions { amount createdAt }
    }
    monthlyStats {
      month
      currency
      income
      expense
      count
    }
  }
}
```

### Alice

```json
{
  "data": {
    "user": {
      "name": "Alice",
      "accounts": [
        {
          "currency": "USD",
          "balance": "5723.68",
          "available": "5423.68",
          "transactions": [
            { "amount": "-9.97", "createdAt": "2026-12-01T08:00:00.000Z" },
            { "amount": "200.00", "createdAt": "2026-04-01T12:00:00.000Z" },
            { "amount": "500.00", "createdAt": "2026-03-20T12:00:00.000Z" },
            { "amount": "2500.10", "createdAt": "2026-03-12T09:00:00.000Z" },
            { "amount": "1000.00", "createdAt": "2026-03-10T10:00:00.000Z" },
            { "amount": "-25.00", "createdAt": "2026-03-09T10:00:00.000Z" },
            { "amount": "-25.00", "createdAt": "2026-03-08T10:00:00.000Z" },
            { "amount": "-64.50", "createdAt": "2026-03-07T10:00:00.000Z" },
            { "amount": "-80.00", "createdAt": "2026-03-06T10:00:00.000Z" },
            { "amount": "-300.00", "createdAt": "2026-03-05T10:00:00.000Z" },
            { "amount": "100.00", "createdAt": "2026-02-28T22:00:00.000Z" },
            { "amount": "-1100.00", "createdAt": "2026-02-20T12:00:00.000Z" },
            { "amount": "75.25", "createdAt": "2026-02-15T10:00:00.000Z" },
            { "amount": "-150.00", "createdAt": "2026-02-14T10:00:00.000Z" },
            { "amount": "-33.33", "createdAt": "2026-02-12T10:00:00.000Z" },
            { "amount": "-33.33", "createdAt": "2026-02-11T10:00:00.000Z" },
            { "amount": "-33.33", "createdAt": "2026-02-10T10:00:00.000Z" },
            { "amount": "49.99", "createdAt": "2026-02-03T11:00:00.000Z" },
            { "amount": "-12.34", "createdAt": "2026-02-01T04:30:00.000Z" },
            { "amount": "0.30", "createdAt": "2026-02-01T00:00:00.000Z" },
            { "amount": "-20.00", "createdAt": "2026-01-31T23:59:59.999Z" },
            { "amount": "50.00", "createdAt": "2026-01-25T11:00:00.000Z" },
            { "amount": "-199.99", "createdAt": "2026-01-20T14:00:00.000Z" },
            { "amount": "2500.10", "createdAt": "2026-01-15T09:00:00.000Z" },
            { "amount": "-1000.00", "createdAt": "2026-01-10T12:00:00.000Z" },
            { "amount": "-45.67", "createdAt": "2026-01-06T03:00:00.000Z" },
            { "amount": "-45.67", "createdAt": "2026-01-05T18:00:00.000Z" },
            { "amount": "0.20", "createdAt": "2026-01-02T10:05:00.000Z" },
            { "amount": "0.10", "createdAt": "2026-01-02T10:00:00.000Z" },
            { "amount": "2500.10", "createdAt": "2025-12-15T09:00:00.000Z" }
          ]
        },
        {
          "currency": "USD",
          "balance": "501.23",
          "available": "301.23",
          "transactions": [
            { "amount": "-200.00", "createdAt": "2026-04-01T12:00:00.000Z" },
            { "amount": "-500.00", "createdAt": "2026-03-20T12:00:00.000Z" },
            { "amount": "1.23", "createdAt": "2026-02-01T00:00:01.000Z" },
            { "amount": "1000.00", "createdAt": "2026-01-10T12:00:00.000Z" }
          ]
        },
        {
          "currency": "EUR",
          "balance": "972.62",
          "available": "972.62",
          "transactions": [
            { "amount": "-500.00", "createdAt": "2026-04-02T10:00:00.000Z" },
            { "amount": "-0.10", "createdAt": "2026-03-26T10:00:00.000Z" },
            { "amount": "0.70", "createdAt": "2026-03-25T10:00:00.000Z" },
            { "amount": "19.99", "createdAt": "2026-03-03T10:00:00.000Z" },
            { "amount": "-19.99", "createdAt": "2026-02-24T10:00:00.000Z" },
            { "amount": "-19.99", "createdAt": "2026-02-23T10:00:00.000Z" },
            { "amount": "-19.99", "createdAt": "2026-02-22T10:00:00.000Z" },
            { "amount": "1012.00", "createdAt": "2026-02-20T12:00:00.000Z" }
          ]
        },
        {
          "currency": "GBP",
          "balance": "0.00",
          "available": "0.00",
          "transactions": []
        }
      ],
      "monthlyStats": [
        { "month": "2025-12", "currency": "USD", "income": "2500.10", "expense": "0.00", "count": 1 },
        { "month": "2026-01", "currency": "USD", "income": "2500.40", "expense": "215.66", "count": 7 },
        { "month": "2026-02", "currency": "EUR", "income": "1012.00", "expense": "59.97", "count": 4 },
        { "month": "2026-02", "currency": "USD", "income": "76.78", "expense": "1062.34", "count": 10 },
        { "month": "2026-03", "currency": "EUR", "income": "0.70", "expense": "-19.89", "count": 3 },
        { "month": "2026-03", "currency": "USD", "income": "2500.10", "expense": "64.50", "count": 2 },
        { "month": "2026-12", "currency": "USD", "income": "0.00", "expense": "9.97", "count": 1 }
      ]
    }
  }
}
```

### Bob

```json
{
  "data": {
    "user": {
      "name": "Bob",
      "accounts": [
        {
          "currency": "USD",
          "balance": "620.57",
          "available": "560.57",
          "transactions": [
            { "amount": "-400.00", "createdAt": "2026-04-20T10:00:00.000Z" },
            { "amount": "400.00", "createdAt": "2026-04-05T10:00:00.000Z" },
            { "amount": "10.00", "createdAt": "2026-03-19T10:00:00.000Z" },
            { "amount": "-60.00", "createdAt": "2026-03-18T10:00:00.000Z" },
            { "amount": "-0.10", "createdAt": "2026-03-17T10:00:00.000Z" },
            { "amount": "-0.10", "createdAt": "2026-03-16T10:00:00.000Z" },
            { "amount": "-0.10", "createdAt": "2026-03-15T10:00:00.000Z" },
            { "amount": "-400.00", "createdAt": "2026-03-10T10:00:00.000Z" },
            { "amount": "-88.88", "createdAt": "2026-03-01T07:59:59.999Z" },
            { "amount": "-500.00", "createdAt": "2026-02-18T12:00:00.000Z" },
            { "amount": "-75.25", "createdAt": "2026-02-15T10:00:00.000Z" },
            { "amount": "150.00", "createdAt": "2026-02-14T10:00:00.000Z" },
            { "amount": "125.00", "createdAt": "2026-02-02T10:00:00.000Z" },
            { "amount": "-250.00", "createdAt": "2026-01-20T10:00:00.000Z" },
            { "amount": "1800.00", "createdAt": "2026-01-15T09:00:00.000Z" }
          ]
        },
        {
          "currency": "EUR",
          "balance": "309.40",
          "available": "309.40",
          "transactions": [
            { "amount": "0.10", "createdAt": "2026-03-26T10:00:00.000Z" },
            { "amount": "-0.70", "createdAt": "2026-03-25T10:00:00.000Z" },
            { "amount": "50.00", "createdAt": "2026-03-01T10:00:00.000Z" },
            { "amount": "-200.00", "createdAt": "2026-02-19T10:00:00.000Z" },
            { "amount": "460.00", "createdAt": "2026-02-18T12:00:00.000Z" }
          ]
        },
        {
          "currency": "EUR",
          "balance": "150.00",
          "available": "116.67",
          "transactions": [
            { "amount": "100.00", "createdAt": "2026-03-04T10:00:00.000Z" },
            { "amount": "-33.33", "createdAt": "2026-03-02T10:00:00.000Z" },
            { "amount": "-50.00", "createdAt": "2026-03-01T10:00:00.000Z" },
            { "amount": "200.00", "createdAt": "2026-02-19T10:00:00.000Z" }
          ]
        }
      ],
      "monthlyStats": [
        { "month": "2026-01", "currency": "USD", "income": "1800.00", "expense": "250.00", "count": 2 },
        { "month": "2026-02", "currency": "EUR", "income": "460.00", "expense": "0.00", "count": 1 },
        { "month": "2026-02", "currency": "USD", "income": "125.00", "expense": "575.25", "count": 3 },
        { "month": "2026-03", "currency": "EUR", "income": "0.10", "expense": "0.70", "count": 2 },
        { "month": "2026-03", "currency": "USD", "income": "10.00", "expense": "489.18", "count": 6 },
        { "month": "2026-04", "currency": "USD", "income": "0.00", "expense": "0.00", "count": 2 }
      ]
    }
  }
}
```

### Charlie

```json
{
  "data": {
    "user": {
      "name": "Charlie",
      "accounts": [
        {
          "currency": "USD",
          "balance": "1047.23",
          "available": "1047.23",
          "transactions": [
            { "amount": "-5000.00", "createdAt": "2026-03-03T10:00:00.000Z" },
            { "amount": "120.00", "createdAt": "2026-03-02T10:00:00.000Z" },
            { "amount": "-120.00", "createdAt": "2026-02-06T10:00:00.000Z" },
            { "amount": "-120.00", "createdAt": "2026-02-05T10:00:00.000Z" },
            { "amount": "-125.00", "createdAt": "2026-02-02T10:00:00.000Z" },
            { "amount": "-77.77", "createdAt": "2026-01-22T10:00:00.000Z" },
            { "amount": "250.00", "createdAt": "2026-01-20T10:00:00.000Z" },
            { "amount": "1000.00", "createdAt": "2026-01-01T01:00:00.000Z" }
          ]
        },
        {
          "currency": "GBP",
          "balance": "0.00",
          "available": "0.00",
          "transactions": [
            { "amount": "300.00", "createdAt": "2026-03-05T10:00:00.000Z" },
            { "amount": "300.00", "createdAt": "2026-03-04T10:00:00.000Z" }
          ]
        }
      ],
      "monthlyStats": [
        { "month": "2026-01", "currency": "USD", "income": "1250.00", "expense": "77.77", "count": 3 },
        { "month": "2026-02", "currency": "USD", "income": "0.00", "expense": "245.00", "count": 2 },
        { "month": "2026-03", "currency": "USD", "income": "0.00", "expense": "-120.00", "count": 1 }
      ]
    }
  }
}
```

## Local development

```bash
cp .env.example .env
npm ci
npx prisma migrate deploy
npm run start:dev
```
