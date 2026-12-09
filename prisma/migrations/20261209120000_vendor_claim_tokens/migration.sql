-- A personal link for every vendor card no account owns yet: the vendor signs in by it and the card
-- becomes theirs. A volatile default is computed per row, so existing cards each get their own token.
-- AlterTable
ALTER TABLE "vendors" ADD COLUMN "claim_token" TEXT DEFAULT replace((gen_random_uuid())::text, '-'::text, ''::text);

-- Cards made from an approved application already belong to that vendor.
UPDATE "vendors" SET "claim_token" = NULL
WHERE EXISTS (SELECT 1 FROM "vendor_applications" WHERE "vendor_applications"."vendor_id" = "vendors"."id");

-- CreateIndex
CREATE UNIQUE INDEX "vendors_claim_token_key" ON "vendors"("claim_token");
