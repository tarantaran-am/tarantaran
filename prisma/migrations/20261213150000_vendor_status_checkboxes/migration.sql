-- Being shown and being verified are plain ticks again, with no dates, and the "asked to be removed" and
-- "awaiting reply" notes go. is_published and is_verified were never dropped after the status-dates
-- migration, so they are brought up to date from the dates the admin set since, then the dates go.
UPDATE "vendors" SET "is_published" = ("hidden_at" IS NULL), "is_verified" = ("verified_at" IS NOT NULL);

-- DropIndex
DROP INDEX "vendors_category_hidden_at_idx";

-- AlterTable
ALTER TABLE "vendors" DROP COLUMN "hidden_at",
DROP COLUMN "verified_at",
DROP COLUMN "removal_requested_at",
DROP COLUMN "awaiting_reply_at";
