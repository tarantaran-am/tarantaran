-- "Is this your page?": requests for access to a vendor page no one owns yet.
-- CreateEnum
CREATE TYPE "ClaimRequestStatus" AS ENUM ('new', 'sent', 'rejected');

-- CreateTable
CREATE TABLE "claim_requests" (
    "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
    "vendor_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "contact" TEXT NOT NULL,
    "locale" TEXT NOT NULL,
    "status" "ClaimRequestStatus" NOT NULL DEFAULT 'new',
    "visitor_hash" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "handled_at" TIMESTAMP(3),

    CONSTRAINT "claim_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "claim_requests_status_created_at_idx" ON "claim_requests"("status", "created_at");

-- CreateIndex
CREATE INDEX "claim_requests_vendor_id_status_idx" ON "claim_requests"("vendor_id", "status");

-- CreateIndex
CREATE INDEX "claim_requests_visitor_hash_created_at_idx" ON "claim_requests"("visitor_hash", "created_at");

-- AddForeignKey
ALTER TABLE "claim_requests" ADD CONSTRAINT "claim_requests_vendor_id_fkey" FOREIGN KEY ("vendor_id") REFERENCES "vendors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Read through Prisma only; RLS without policies keeps it closed to the Supabase Data API.
ALTER TABLE "claim_requests" ENABLE ROW LEVEL SECURITY;
