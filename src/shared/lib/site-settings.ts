import "server-only";

import { cache } from "react";
import { unstable_cache } from "next/cache";
import { prisma } from "@/shared/lib/db";
import { shownVendorWhere } from "@/shared/lib/vendor-status";

// Site-wide switches the admin sets (the SiteSettings row). Cached under SITE_SETTINGS_TAG, which the
// admin's save expires together with every vendor tag the change affects.

export const SITE_SETTINGS_TAG = "site-settings";

export type SiteSettings = { hideUnconfirmedVendors: boolean };

const DEFAULTS: SiteSettings = { hideUnconfirmedVendors: false };

export const getSiteSettings = cache(
  unstable_cache(
    async (): Promise<SiteSettings> => {
      const row = await prisma.siteSettings.findUnique({
        where: { id: 1 },
        select: { hideUnconfirmedVendors: true },
      });
      return row ?? DEFAULTS;
    },
    ["site-settings", process.env.NEXT_PUBLIC_APP_VERSION ?? "dev"],
    { tags: [SITE_SETTINGS_TAG] },
  ),
);

// Which vendors the site shows now; see vendor-status.ts.
export async function getShownVendorWhere() {
  return shownVendorWhere((await getSiteSettings()).hideUnconfirmedVendors);
}
