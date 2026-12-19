import type { Prisma } from "@/generated/prisma/client";
import { isShownVendor } from "@/shared/lib/vendor-status";
import { VENDOR_COUNTS_TAG, VENDOR_PATHS_TAG, VENDOR_TOTAL_TAG, vendorTag } from "@/shared/lib/vendor-cache-tags";

// Which cached vendor data an admin edit makes stale. Pages are not listed here: each cached page carries
// the tags of the data it read (see vendor-cache-tags.ts), so expiring a tag refreshes every page that
// shows it, including pages added later.

export const VENDOR_PAGES_SELECT = {
  slug: true,
  category: true,
  extraCategories: true,
  isPublished: true,
  outreachStatus: true,
} satisfies Prisma.VendorSelect;

export type VendorPagesState = Prisma.VendorGetPayload<{ select: typeof VENDOR_PAGES_SELECT }>;

// What the per-category counts include for a vendor: nothing unless it is shown, else each of its categories.
function countedCategories(vendor: VendorPagesState | null, hideUnconfirmed: boolean): string {
  if (!vendor || !isShownVendor(vendor, hideUnconfirmed)) return "";
  return [vendor.category, ...vendor.extraCategories].sort().join(",");
}

// The vendor's address among the shown ones, or nothing when it is not shown.
function listedAddress(vendor: VendorPagesState | null, hideUnconfirmed: boolean): string {
  return vendor && isShownVendor(vendor, hideUnconfirmed) ? `${vendor.category}/${vendor.slug}` : "";
}

// `before` is null for a new vendor, `after` for a deleted one. `hideUnconfirmed` is the site setting.
export function vendorTagsToRefresh(
  before: VendorPagesState | null,
  after: VendorPagesState | null,
  hideUnconfirmed: boolean,
): string[] {
  const counted = (vendor: VendorPagesState | null) => countedCategories(vendor, hideUnconfirmed);
  const listed = (vendor: VendorPagesState | null) => listedAddress(vendor, hideUnconfirmed);
  const tags = new Set<string>();
  // Both addresses when the category or slug changed: the old one must turn into a 404.
  for (const vendor of [before, after]) {
    if (vendor) tags.add(vendorTag(vendor.category, vendor.slug));
  }
  if (counted(before) !== counted(after)) tags.add(VENDOR_COUNTS_TAG);
  if (Boolean(listed(before)) !== Boolean(listed(after))) tags.add(VENDOR_TOTAL_TAG);
  if (listed(before) !== listed(after)) tags.add(VENDOR_PATHS_TAG);
  return [...tags];
}
