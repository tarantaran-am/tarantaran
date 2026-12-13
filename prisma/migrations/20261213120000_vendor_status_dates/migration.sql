-- Vendor statuses become separate dated facts, none depending on another. This step only adds and fills
-- the new columns; is_published, is_verified and messaged_at are dropped by the next migration, once the
-- code that reads them is gone. The real dates are unknown, so existing ones get the day of this migration.

-- AlterTable
ALTER TABLE "vendors" ADD COLUMN "hidden_at" TIMESTAMP(3),
ADD COLUMN "verified_at" TIMESTAMP(3),
ADD COLUMN "awaiting_reply_at" TIMESTAMP(3);

UPDATE "vendors" SET "hidden_at" = CURRENT_TIMESTAMP WHERE NOT "is_published";
UPDATE "vendors" SET "verified_at" = CURRENT_TIMESTAMP WHERE "is_verified";
-- A vendor the admin messaged and has not verified yet is still waiting to answer.
UPDATE "vendors" SET "awaiting_reply_at" = "messaged_at" WHERE NOT "is_verified";

-- CreateIndex
CREATE INDEX "vendors_category_hidden_at_idx" ON "vendors"("category", "hidden_at");
