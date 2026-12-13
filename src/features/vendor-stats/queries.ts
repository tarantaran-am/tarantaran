import "server-only";
import { prisma } from "@/shared/lib/db";

const DAY_MS = 24 * 60 * 60 * 1000;
export const RECENT_DAYS = 30;

export type Count = { recent: number; total: number };

export type CardStats = {
  vendorId: string;
  reveals: Count;
  clicks: Count;
  leads: Count;
  favorites: Count;
};

// The vendor's own card, through their application; null while they have none.
export async function getCardStats(accountId: string, now = new Date()): Promise<CardStats | null> {
  const application = await prisma.vendorApplication.findUnique({
    where: { accountId },
    select: { vendorId: true, vendor: { select: { outreachStatus: true } } },
  });
  const vendorId = application?.vendorId;
  // A page taken down because the vendor declined has no statistics to show.
  if (!vendorId || application.vendor?.outreachStatus === "declined") return null;

  const since = new Date(now.getTime() - RECENT_DAYS * DAY_MS);
  const recent = { createdAt: { gte: since } };
  const [eventsTotal, eventsRecent, leadsTotal, leadsRecent, favoritesTotal, favoritesRecent] = await Promise.all([
    prisma.contactEvent.groupBy({ by: ["kind"], where: { vendorId }, _count: { _all: true } }),
    prisma.contactEvent.groupBy({ by: ["kind"], where: { vendorId, ...recent }, _count: { _all: true } }),
    prisma.vendorLead.count({ where: { vendorId } }),
    prisma.vendorLead.count({ where: { vendorId, ...recent } }),
    prisma.favorite.count({ where: { vendorId } }),
    prisma.favorite.count({ where: { vendorId, ...recent } }),
  ]);

  type Events = typeof eventsTotal;
  const reveals = (events: Events) => events.find((row) => row.kind === "reveal")?._count._all ?? 0;
  const clicks = (events: Events) =>
    events.filter((row) => row.kind !== "reveal").reduce((sum, row) => sum + row._count._all, 0);

  return {
    vendorId,
    reveals: { recent: reveals(eventsRecent), total: reveals(eventsTotal) },
    clicks: { recent: clicks(eventsRecent), total: clicks(eventsTotal) },
    leads: { recent: leadsRecent, total: leadsTotal },
    favorites: { recent: favoritesRecent, total: favoritesTotal },
  };
}
