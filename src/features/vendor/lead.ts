import "server-only";
import { after } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { prisma } from "@/shared/lib/db";
import { getShownVendorWhere } from "@/shared/lib/site-settings";
import { formatFullPhone } from "@/shared/lib/phone";
import type { Locale } from "@/shared/model/types";
import { checkLead, type LeadField, type LeadValues } from "./lead-form";
import { notifyNewLead } from "./lead-notification";

// A request to a vendor, shared by the Server Action (online) and /api/outbox (a request made without
// a connection, sent later from the device). Throws on database errors.

const RATE_LIMIT = { max: 20, windowMs: 60 * 60 * 1000 };

export type LeadOutcome =
  | { status: "sent" }
  | { status: "invalid"; invalid: LeadField[] }
  | { status: "limited" }
  // The vendor is gone or hidden.
  | { status: "missing" };

// `id` is made by the browser for each request, so one that arrives twice is saved, and sent to the
// vendor, once.
export async function createLead(
  { id, vendorId, locale, values }: { id?: string; vendorId: string; locale: Locale; values: LeadValues },
  visitorHash: string,
): Promise<LeadOutcome> {
  const checked = checkLead(values);
  if ("invalid" in checked) return { status: "invalid", invalid: checked.invalid };
  const { name, eventDate, message } = checked.lead;

  if (id && (await prisma.vendorLead.findUnique({ where: { id }, select: { id: true } }))) return { status: "sent" };

  const recent = await prisma.vendorLead.count({
    where: { visitorHash, createdAt: { gte: new Date(Date.now() - RATE_LIMIT.windowMs) } },
  });
  if (recent >= RATE_LIMIT.max) return { status: "limited" };

  const vendor = await prisma.vendor.findFirst({
    where: { id: vendorId, ...(await getShownVendorWhere()) },
    select: { id: true, slug: true, category: true, nameRu: true, phone: true, whatsapp: true, telegram: true },
  });
  if (!vendor) return { status: "missing" };

  const phone = formatFullPhone(values.phoneCountry, values.phone);
  const { count } = await prisma.vendorLead.createMany({
    data: [
      {
        ...(id && { id }),
        vendorId: vendor.id,
        name,
        phone,
        eventDate: eventDate ? new Date(eventDate) : null,
        message: message || null,
        contactWhatsapp: values.whatsapp,
        contactTelegram: values.telegram,
        locale,
        visitorHash,
      },
    ],
    skipDuplicates: true,
  });

  // A copy racing past the check above saved nothing: the vendor hears of the request once. The lead
  // is saved either way; a Telegram outage must not turn it into an error for the visitor.
  if (count > 0) {
    after(() =>
      notifyNewLead({ vendor, lead: { ...values, name, phone, eventDate, message, locale } }).catch((error) =>
        Sentry.captureException(error),
      ),
    );
  }
  return { status: "sent" };
}
