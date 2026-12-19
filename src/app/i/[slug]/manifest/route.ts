import type { MetadataRoute } from "next";
import { getPublishedInvitation } from "@/features/invitations/queries";
import { THEMES } from "@/features/invitations/themes";

// Each invitation is an app of its own on the guest's home screen: it opens the invitation, not the
// site's home page, under the couple's names. The site's manifest (app/manifest.ts) is for the site.
export const revalidate = 3600;

export async function GET(_request: Request, { params }: RouteContext<"/i/[slug]/manifest">) {
  const invitation = await getPublishedInvitation((await params).slug);
  if (!invitation?.slug) return new Response("Not found", { status: 404 });

  const path = `/i/${invitation.slug}`;
  const names = `${invitation.partnerOne} & ${invitation.partnerTwo}`;
  const manifest: MetadataRoute.Manifest = {
    id: path,
    name: names,
    short_name: names,
    lang: invitation.language,
    start_url: path,
    scope: path,
    display: "standalone",
    // The page colour of the template, for the splash screen while the app starts.
    background_color: THEMES[invitation.template].colors.page,
    theme_color: THEMES[invitation.template].colors.page,
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };

  return Response.json(manifest, { headers: { "Content-Type": "application/manifest+json" } });
}
