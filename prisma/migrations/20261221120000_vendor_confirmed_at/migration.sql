-- The day a vendor agreed to be listed, set by hand in the admin.
-- AlterTable
ALTER TABLE "vendors" ADD COLUMN "confirmed_at" DATE;

-- Vendors that already have a trial got it for 3 months from their confirmation.
UPDATE "vendors" SET "confirmed_at" = ("trial_until" - INTERVAL '3 months')::date WHERE "trial_until" IS NOT NULL;
