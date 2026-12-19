import type { Prisma } from "@/generated/prisma/client";

// The one definition of which vendors the site shows and which carry the badge. Every query on the site,
// and anything that acts on a vendor from it (a lead, a favorite, a contact click), uses these, so a new
// rule for being shown is added here once. Which vendors are shown depends on the admin's site setting
// «Скрыть неподтверждённых»: read it with getShownVendorWhere() in site-settings.ts.

// A vendor who declined stays off the site even if "На сайте" is ticked again by mistake. With
// `hideUnconfirmed` only vendors who agreed are shown.
export function shownVendorWhere(hideUnconfirmed: boolean) {
  return {
    isPublished: true,
    outreachStatus: hideUnconfirmed ? "agreed" : { not: "declined" },
  } satisfies Prisma.VendorWhereInput;
}

// shownVendorWhere() for a vendor already loaded.
export function isShownVendor(
  vendor: { isPublished: boolean; outreachStatus: string },
  hideUnconfirmed: boolean,
): boolean {
  if (!vendor.isPublished) return false;
  return hideUnconfirmed ? vendor.outreachStatus === "agreed" : vendor.outreachStatus !== "declined";
}

export const VERIFIED_VENDOR = { outreachStatus: "agreed" } satisfies Prisma.VendorWhereInput;
