import "server-only";
import { updateTag } from "next/cache";
import { prisma } from "@/shared/lib/db";
import { getSiteSettings } from "@/shared/lib/site-settings";
import { announcePages } from "@/features/seo/announce";
import { VENDOR_PAGES_SELECT, vendorPathsToAnnounce, vendorTagsToRefresh, type VendorPagesState } from "./vendor-pages";

// Read before and after a change to a vendor; null when there is no such vendor (not yet, or no longer).
export function readVendorPagesState(vendorId: string): Promise<VendorPagesState | null> {
  return prisma.vendor.findUnique({ where: { id: vendorId }, select: VENDOR_PAGES_SELECT });
}

// Refreshes only the public pages the change shows up on: expires the vendor data it made stale, and
// Next.js rebuilds the pages that read it on their next visit. See vendor-pages.ts. updateTag, not
// revalidateTag: the next visitor waits for the fresh page instead of being served the old one.
// Also reports the vendor's own page to search engines. Server Actions only.
export async function refreshVendorPages(before: VendorPagesState | null, after: VendorPagesState | null) {
  const { hideUnconfirmedVendors } = await getSiteSettings();
  for (const tag of vendorTagsToRefresh(before, after, hideUnconfirmedVendors)) updateTag(tag);
  announcePages(vendorPathsToAnnounce(before, after, hideUnconfirmedVendors));
}
