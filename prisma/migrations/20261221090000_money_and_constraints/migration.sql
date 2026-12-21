ALTER TABLE "transactions"
  ALTER COLUMN "amount" TYPE DECIMAL(18, 2) USING ROUND("amount"::numeric, 2),
  ALTER COLUMN "created_at" SET DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE "transactions"
  ADD CONSTRAINT "transactions_amount_positive" CHECK ("amount" > 0),
  ADD CONSTRAINT "transactions_has_account" CHECK ("account_from" IS NOT NULL OR "account_to" IS NOT NULL),
  ADD CONSTRAINT "transactions_distinct_accounts" CHECK ("account_from" <> "account_to");

CREATE UNIQUE INDEX "users_name_key" ON "users"("name");
CREATE INDEX "accounts_user_id_idx" ON "accounts"("user_id");
CREATE INDEX "transactions_account_from_idx" ON "transactions"("account_from");
CREATE INDEX "transactions_account_to_idx" ON "transactions"("account_to");
CREATE INDEX "transactions_parent_id_idx" ON "transactions"("parent_id");

SELECT setval(pg_get_serial_sequence('"users"', 'id'), (SELECT MAX("id") FROM "users"));
SELECT setval(pg_get_serial_sequence('"accounts"', 'id'), (SELECT MAX("id") FROM "accounts"));
SELECT setval(pg_get_serial_sequence('"transactions"', 'id'), (SELECT MAX("id") FROM "transactions"));
