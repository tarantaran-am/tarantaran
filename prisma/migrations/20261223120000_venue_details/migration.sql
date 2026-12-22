-- Details of a venue, all optional: how many guests, the price per guest, the food, parking, a yard and where it is.
-- CreateEnum
CREATE TYPE "Cuisine" AS ENUM ('armenian', 'european', 'georgian', 'italian', 'eastern', 'russian');

-- AlterTable
ALTER TABLE "vendors"
  ADD COLUMN "capacity" INTEGER,
  ADD COLUMN "guest_price_from" INTEGER,
  ADD COLUMN "guest_price_to" INTEGER,
  ADD COLUMN "cuisines" "Cuisine"[] DEFAULT ARRAY[]::"Cuisine"[],
  ADD COLUMN "parking" BOOLEAN,
  ADD COLUMN "outdoor" BOOLEAN,
  ADD COLUMN "latitude" DOUBLE PRECISION,
  ADD COLUMN "longitude" DOUBLE PRECISION,
  ADD COLUMN "content_updated_at" TIMESTAMP(3);

-- When the card's public content last changed, for the sitemap. The default comes in a step of its own, so the
-- cards that exist already keep NULL ("not known") instead of all claiming to have changed today.
ALTER TABLE "vendors" ALTER COLUMN "content_updated_at" SET DEFAULT CURRENT_TIMESTAMP;
