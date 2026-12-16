import type { Prisma } from "@/generated/prisma/client";

// The one definition of which vendors the site shows and which carry the badge. Every query on the site,
// and anything that acts on a vendor from it (a lead, a favorite, a contact click), uses these, so a new
// rule for being shown is added here once.

// A vendor who declined stays off the site even if "На сайте" is ticked again by mistake.
export const SHOWN_VENDOR = {
  isPublished: true,
  outreachStatus: { not: "declined" },
} satisfies Prisma.VendorWhereInput;

// SHOWN_VENDOR for a vendor already loaded.
export function isShownVendor(vendor: { isPublished: boolean; outreachStatus: string }): boolean {
  return vendor.isPublished && vendor.outreachStatus !== "declined";
}

export const VERIFIED_VENDOR = { outreachStatus: "agreed" } satisfies Prisma.VendorWhereInput;
