-- A vendor who asked to be taken off the site: the card stays, hidden and without photos.
-- AlterTable
ALTER TABLE "vendors" ADD COLUMN "removal_requested" BOOLEAN NOT NULL DEFAULT false;
