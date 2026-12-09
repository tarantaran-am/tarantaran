-- When a vendor asked to be taken off the site: the card stays hidden and marked instead of being deleted.
-- AlterTable
ALTER TABLE "vendors" ADD COLUMN "removal_requested_at" TIMESTAMP(3);
