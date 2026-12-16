import type { MetadataRoute } from "next";
import { buildSitemap } from "@/features/seo/sitemap";

// Rebuilt on deploy, and by refreshVendorPages() when an admin edit adds, removes or moves a shown vendor.
// export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return buildSitemap();
}
