-- Site-wide switches set in the admin: for now, hiding every vendor who hasn't agreed yet.
-- CreateTable
CREATE TABLE "site_settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "hide_unconfirmed_vendors" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "site_settings_pkey" PRIMARY KEY ("id")
);

-- Only the server reads it, through Prisma; nothing for the public API.
ALTER TABLE "site_settings" ENABLE ROW LEVEL SECURITY;
