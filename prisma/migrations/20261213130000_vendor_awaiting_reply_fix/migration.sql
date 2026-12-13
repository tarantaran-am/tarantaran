-- The previous migration carried the old "messaged" tick over to "awaiting reply" for every unverified
-- vendor, but a vendor marked as asking to be removed had answered already. Only the carried-over dates
-- are cleared: ones the admin set since differ from messaged_at and stay.
UPDATE "vendors"
SET "awaiting_reply_at" = NULL
WHERE "removal_requested_at" IS NOT NULL
  AND "awaiting_reply_at" = "messaged_at";
