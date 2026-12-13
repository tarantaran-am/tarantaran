-- The "verified" tick and the "asked to be removed" mark become one status of the admin's contact with
-- the vendor: verified vendors are "agreed", those who asked to be removed are "declined".
-- CreateEnum
CREATE TYPE "OutreachStatus" AS ENUM ('not_contacted', 'awaiting_reply', 'agreed', 'declined');

-- AlterTable
ALTER TABLE "vendors" ADD COLUMN "outreach_status" "OutreachStatus" NOT NULL DEFAULT 'not_contacted';

UPDATE "vendors" SET "outreach_status" = 'agreed' WHERE "is_verified";
UPDATE "vendors" SET "outreach_status" = 'declined' WHERE "removal_requested";

-- AlterTable
ALTER TABLE "vendors" DROP COLUMN "is_verified",
DROP COLUMN "removal_requested";
