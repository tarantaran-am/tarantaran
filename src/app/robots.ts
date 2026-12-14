import type { MetadataRoute } from "next";
import { isProductionDeployment } from "@/shared/config/deployment";
import { SITE_URL } from "@/shared/config/seo";

// Meta's AI crawlers fetch every photo at every width, and each new width is one more download of the
// original from Supabase Storage, whose Free plan allows 5 GB of it a month. They may still read the
// pages, so Meta AI can cite them; link previews and ads use other Meta crawlers, which stay allowed.
const PHOTO_HUNGRY_BOTS = ["meta-externalagent", "meta-webindexer"];

export default function robots(): MetadataRoute.Robots {
  if (!isProductionDeployment) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: "/admin" },
      // A crawler follows only the group that names it, so this one repeats /admin.
      { userAgent: PHOTO_HUNGRY_BOTS, allow: "/", disallow: ["/admin", "/_next/image"] },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
