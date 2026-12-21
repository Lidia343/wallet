# Decisions


## Money type

Went with NUMERIC(18, 2) in Postgres, Prisma.Decimal on the backend, and a custom Decimal scalar in GraphQL (serialized as string).
The starter had DOUBLE PRECISION which obviously breaks for money because of float rounding (0.1 + 0.2 !== 0.3). Since the seed is full of 0.10, 0.20, 0.30 amounts, sums quickly turn into stuff like 972.6200000000001. Using NUMERIC avoids this in the DB, and returning strings in GraphQL keeps the precision intact on the client side too, since GraphQL's default Float is just a double.
For validation, incoming amounts are checked against a regex (up to 16 digits before the dot, max 2 after) so things like 1.234 get rejected instead of silently rounded. I left the existing migrations as they were and added a new one to alter the column type and add a few sanity constraints: CHECK (amount > 0), at least one account per transaction, and preventing transfers where source and destination are the same.

## Primary keys and seed data

Kept SERIAL for primary keys. The only catch was that the seed script inserts hardcoded IDs without advancing the sequences, so the very first normal insert would try ID 1 and crash. The new migration resets all three sequences via setval (on a fresh DB with the seed, the next transaction gets ID 71).
Also added a unique index on users.name. Lookups are exact and case-sensitive, and the seed has pretty close names (Alice, alice, Alice Jr, Charlie, Charlotte), so having a unique index prevents any ambiguous matches.

## Balance and available

Both values are calculated in a single SQL query (findBalances in wallet.sql.ts).
Basically, balance is completed incoming minus completed outgoing transfers. available takes balance and subtracts active holds (outgoing HELD transactions that don't have a COMPLETED or FAILED child yet). Failed ones are ignored, and incoming holds don't affect anything until they actually settle.
Checked the query manually against Alice's account 101 from the seed to be sure:
• Credits (8276.14) minus debits (2552.46) gives 5723.68 (balance).
• Tx 22 (300.00) is still HELD with no child transactions, bringing available down to 5423.68.
• Tx 4 was settled by child 5, so only tx 5 is counted.
• Tx 23 was partially captured by child 24 (64.50), releasing the rest of the hold.
• Tx 25 was voided by failed child 26.
• Tx 27 is an incoming hold, so it's ignored.

## Monthly stats

Stats are fetched in one SQL query per user, grouped by month and currency:
• Months are truncated in UTC. There are a few edge-case records right on month boundaries in the seed (tx 11 ends up in Feb in UTC, 45 in March, 58 in Jan).
• Only COMPLETED transactions are included.
• Internal transfers between accounts owned by the same user are excluded from both income and expense.
• External incoming = income, external outgoing = expense.
• If a completed child transaction moves money in the opposite direction of its parent, it's treated as a refund (unless the parent itself is already a refund). Incoming refunds subtract from expenses, outgoing ones subtract from income. When a refund settles in a later month than the original purchase, that month's expenses can end up negative (happens with Alice's EUR and Charlie's March totals), which still makes more sense than artificially inflating income.
• Tx 53 reverses refund 52, so it counts as a regular expense and cancels out tx 52 for Bob in April.
• count only tracks transactions that actually contributed to income or expense.
• Currencies are kept separate because there are no exchange rates anywhere in the dataset (the FX Desk rows in the seed are just separate single-currency transfers).

## Mutations and concurrency

Every write operation runs inside a DB transaction. We lock the sender account row with SELECT ... FOR NO KEY UPDATE, recalculate available, and then insert the transaction.
In-memory locks stop working the moment you run more than one app instance, so locking really has to be in Postgres. Under READ COMMITTED, a concurrent withdrawal just waits on the row lock and reads the updated committed state once the first tx finishes.
Used FOR NO KEY UPDATE instead of FOR UPDATE. When inserting a transaction, Postgres takes a FOR KEY SHARE lock on the referenced account row due to the foreign key. FOR UPDATE would block concurrent deposits and incoming transfers while a withdrawal is in flight, whereas FOR NO KEY UPDATE lets them go through without waiting. Locking only the sender also prevents deadlocks if two users happen to send money to each other at the exact same time. Deposits don't take row locks at all since they only add funds.
To verify this under load, I ran two app instances against an account with 100.00 and fired 20 parallel 30.00 withdrawals alternating between them — 3 succeeded, 17 failed with INSUFFICIENT_FUNDS, and the balance ended up at 10.00.
Validation rules are pretty standard: positive amounts only, transfers require two different accounts in the same currency, and withdrawals/transfers check against available, not balance.
What's still missing: idempotency keys (retrying a timed-out request could create a duplicate tx) and proper auth.

## Nested data in GraphQL

• user does a single lookup query by name.
• User.accounts fetches accounts along with pre-calculated balances in one query.
• User.monthlyStats runs one query, and only if it's actually requested in the GraphQL selection set.
• Account.transactions uses a request-scoped DataLoader to batch transactions across all parent accounts into one query, using a window function for the per-account limit (default 100, max 500).
So the main query from the README hits the DB 3 times without transactions and 4 times with them, regardless of how many accounts the user has. Much cleaner than doing a giant Prisma include and summing balances in TypeScript.

## Database initialization

Migrations run via a one-shot migrate service in Docker Compose. The app containers use depends_on with service_completed_successfully, so the API waits until the schema is ready and exits immediately if a migration fails.
Running prisma migrate deploy in the app entrypoint works because of Prisma's advisory locks, but it forces you to keep Prisma CLI in the runtime image and adds unnecessary lock contention on startup. A separate init job is simpler.

## Dockerfile

Multi-stage setup:
• build: installs all dependencies and compiles TS.
• migrate: extends build with a CMD for running Prisma migrations.
• prod-deps: installs production dependencies only.
• runtime: node:24-alpine, copies prod-deps and dist, runs as non-root node.
This keeps TypeScript, Nest CLI, Prisma CLI, and raw .ts files out of the final image. Didn't have a running Docker daemon in my environment to measure the exact image size or startup time, so I tested locally that dist runs fine with only production node_modules.

## Template conventions

Things from the starter template I dropped and why:
• Microservices over TCP with CQRS everywhere — total overkill for a single Nest app with one module.
• Float money with Math.round -> replaced with NUMERIC/Decimal.
• In-memory per-account locks and balance cache (the template assumed nginx sticky sessions, which the provided nginx.conf didn't even configure, plus it breaks on restarts anyway). Locking is in Postgres now, and I dropped the cache since a stale balance is way worse than a slightly slower query.
• Single include + summing in TS -> replaced with raw SQL and DataLoader.
• Port 3917 -> unified everything (nginx, compose, app) on 3000.
• Committing src/generated -> kept it in .gitignore and generate it during npm ci in the build stage.
• make inside the image and running migrations on app boot -> moved to the migrate job.
• Weird 17s healthcheck interval -> changed to 5s.
• Specs in tests/ with Jest -> Jest wasn't set up in the project and I didn't write tests.
Also had to fix a few broken things in the starter template itself: package-lock.json was out of sync with package.json (npm ci failed), node dist/main doesn't work in an ESM project (needs dist/main.js), strict mode was only partially enabled in tsconfig.json, created_at had no default value, and --abort-on-container-exit in the Makefile would tear down the whole stack as soon as the migration container exited.
