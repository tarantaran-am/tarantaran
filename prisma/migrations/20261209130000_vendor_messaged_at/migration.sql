-- The admin's note that a vendor was messaged about being listed on the site.
-- AlterTable
ALTER TABLE "vendors" ADD COLUMN "messaged_at" TIMESTAMP(3);
