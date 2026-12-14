import type { MetadataRoute } from "next";
import { buildSitemap } from "@/features/seo/sitemap";

// Rebuilt on deploy and refreshed by refreshPublicPages() when vendors change in the admin.
// export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return buildSitemap();
}
