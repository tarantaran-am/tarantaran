-- The last day of an agreed vendor's free trial, set by hand in the admin.
-- AlterTable
ALTER TABLE "vendors" ADD COLUMN "trial_until" DATE;
