import "server-only";
import { after } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { prisma } from "@/shared/lib/db";
import { getShownVendorWhere } from "@/shared/lib/site-settings";
import type { Locale } from "@/shared/model/types";
import { checkClaimRequest, type ClaimRequestField, type ClaimRequestValues } from "./request-form";
import { notifyClaimRequest } from "./request-notification";

// "Is this your page?" sent from a vendor page. Nothing is handed out here: the request waits for the
// admin, who sends the card's personal link to the contact the card itself lists.

const RATE_LIMIT = { max: 5, windowMs: 60 * 60 * 1000 };
// Open requests kept per card: enough for the owner to get through if someone else tried first.
const OPEN_PER_VENDOR = 3;

export type ClaimRequestOutcome =
  | { status: "sent" }
  | { status: "invalid"; invalid: ClaimRequestField[] }
  | { status: "limited" }
  // Gone, hidden, confirmed or already owned: nothing to request.
  | { status: "unavailable" };

export async function createClaimRequest(
  { vendorId, locale, values }: { vendorId: string; locale: Locale; values: ClaimRequestValues },
  visitorHash: string,
): Promise<ClaimRequestOutcome> {
  const checked = checkClaimRequest(values);
  if ("invalid" in checked) return { status: "invalid", invalid: checked.invalid };
  const { name, contact } = checked.request;

  const recent = await prisma.claimRequest.count({
    where: { visitorHash, createdAt: { gte: new Date(Date.now() - RATE_LIMIT.windowMs) } },
  });
  if (recent >= RATE_LIMIT.max) return { status: "limited" };

  const vendor = await prisma.vendor.findFirst({
    where: {
      id: vendorId,
      ...(await getShownVendorWhere()),
      outreachStatus: { not: "agreed" },
      claimToken: { not: null },
    },
    select: {
      id: true,
      slug: true,
      category: true,
      nameRu: true,
      phone: true,
      instagram: true,
      whatsapp: true,
      claimRequests: { where: { status: "new" }, select: { visitorHash: true } },
    },
  });
  if (!vendor) return { status: "unavailable" };

  // The same visitor sending again, or a card with enough waiting already: the admin has what they need.
  const open = vendor.claimRequests;
  if (open.some((request) => request.visitorHash === visitorHash) || open.length >= OPEN_PER_VENDOR) {
    return { status: "sent" };
  }

  await prisma.claimRequest.create({ data: { vendorId: vendor.id, name, contact, locale, visitorHash } });

  // Saved either way; a Telegram outage must not turn it into an error for the visitor.
  after(() =>
    notifyClaimRequest({ vendor, request: { name, contact, locale } }).catch((error) => Sentry.captureException(error)),
  );
  return { status: "sent" };
}
