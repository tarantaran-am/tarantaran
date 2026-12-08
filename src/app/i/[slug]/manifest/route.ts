import type { MetadataRoute } from "next";
import { getPublishedInvitation } from "@/features/invitations/queries";
import type { InvitationTemplateName } from "@/features/invitations/content";

// Each invitation is an app of its own on the guest's home screen: it opens the invitation, not the
// site's home page, under the couple's names. The site's manifest (app/manifest.ts) is for the site.
export const revalidate = 3600;

// The page colour of each template (see themes.ts), for the splash screen while the app starts.
const BACKGROUND: Record<InvitationTemplateName, string> = {
  classic: "#faf6f0",
  minimal: "#ffffff",
  photo: "#f6f2ed",
};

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
    background_color: BACKGROUND[invitation.template],
    theme_color: BACKGROUND[invitation.template],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };

  return Response.json(manifest, { headers: { "Content-Type": "application/manifest+json" } });
}
