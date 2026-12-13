-- The old "messaged" tick goes for good: its dates are cleared from "awaiting reply", where the status-dates
-- migration had carried them, and the column is dropped. Dates the admin set by hand differ and stay.
UPDATE "vendors"
SET "awaiting_reply_at" = NULL
WHERE "awaiting_reply_at" = "messaged_at";

-- AlterTable
ALTER TABLE "vendors" DROP COLUMN "messaged_at";
