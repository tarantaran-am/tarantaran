import { removeAbandonedUploads } from "@/shared/lib/photo/uploads";

// Run daily by Vercel Cron (vercel.json): deletes photos that were uploaded but never finished, for example
// because the page was closed. No secret: all a call can do is remove what is already due.
export const dynamic = "force-dynamic";

export async function GET() {
  const [vendors, invitations] = await Promise.all([
    removeAbandonedUploads("vendors"),
    removeAbandonedUploads("invitations"),
  ]);
  return Response.json({ deleted: vendors + invitations });
}
