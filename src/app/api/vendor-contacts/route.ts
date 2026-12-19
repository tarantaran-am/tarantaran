import { z } from "zod";
import { routing } from "@/i18n/routing";
import { prisma } from "@/shared/lib/db";
import { getShownVendorWhere } from "@/shared/lib/site-settings";
import { clientIp } from "@/shared/lib/client-ip";
import { saltedHash } from "@/shared/lib/salted-hash";
import { isProductionDeployment } from "@/shared/config/deployment";
import { CONTACT_EVENT_KINDS } from "@/shared/config/social";

const bodySchema = z.object({
  vendorId: z.uuid(),
  kind: z.enum(CONTACT_EVENT_KINDS),
  locale: z.enum(routing.locales),
});

const YEREVAN_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Yerevan" });

const BOT_UA = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit/i;

export async function POST(request: Request) {
  // Browsers always send Origin on POST; reject other sites making their visitors report events for them.
  const origin = request.headers.get("origin");
  if (!origin || URL.parse(origin)?.host !== request.headers.get("host")) {
    return new Response(null, { status: 403 });
  }

  // These stats are shown to vendors, so clicks from local runs, previews and the staging site
  // (which shares the production database) must not count.
  if (!isProductionDeployment) return new Response(null, { status: 204 });

  const userAgent = request.headers.get("user-agent") ?? "";
  if (!userAgent || BOT_UA.test(userAgent)) return new Response(null, { status: 204 });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });
  const { vendorId, kind, locale } = parsed.data;

  const vendor = await prisma.vendor.findFirst({
    where: { id: vendorId, ...(await getShownVendorWhere()) },
    select: { id: true },
  });
  if (!vendor) return new Response(null, { status: 404 });

  const ip = clientIp(request.headers);
  const day = YEREVAN_DAY.format(new Date());
  const visitorHash = saltedHash(day, ip, userAgent);

  await prisma.contactEvent.createMany({
    data: [{ vendorId, kind, locale, day: new Date(day), visitorHash }],
    skipDuplicates: true,
  });

  return new Response(null, { status: 204 });
}
