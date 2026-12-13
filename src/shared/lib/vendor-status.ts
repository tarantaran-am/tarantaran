import type { Prisma } from "@/generated/prisma/client";

// The one definition of which vendors the site shows and which carry the badge. Every query on the site,
// and anything that acts on a vendor from it (a lead, a favorite, a contact click), uses these, so a new
// rule for being shown is added here once.

export const SHOWN_VENDOR = { hiddenAt: null } satisfies Prisma.VendorWhereInput;

export const VERIFIED_VENDOR = { verifiedAt: { not: null } } satisfies Prisma.VendorWhereInput;

const TIME_ZONE = "Asia/Yerevan";

// A checkbox in the admin form as a dated fact: an unchanged box keeps its first date.
export function dateFor(on: boolean, current: Date | null | undefined, now: Date): Date | null {
  return on ? (current ?? now) : null;
}

// The admin sets the dated marks as days (yyyy-mm-dd, Yerevan time); "" when the mark is off.
export function yerevanDay(date: Date | null | undefined): string {
  return date ? date.toLocaleDateString("en-CA", { timeZone: TIME_ZONE }) : "";
}

// A day left as it was keeps the stored moment; a new day is stored as its midnight in Yerevan.
export function dateFromDay(day: string, current: Date | null | undefined): Date | null {
  if (!day) return null;
  if (current && yerevanDay(current) === day) return current;
  return new Date(`${day}T00:00:00+04:00`);
}
