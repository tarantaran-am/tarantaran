"use server";

import { headers } from "next/headers";
import * as Sentry from "@sentry/nextjs";
import { z } from "zod";
import { routing } from "@/i18n/routing";
import { clientIp } from "@/shared/lib/client-ip";
import { saltedHash } from "@/shared/lib/salted-hash";
import { leadValuesFrom, type LeadField, type LeadValues } from "./lead-form";
import { createLead } from "./lead";

export type LeadFormState =
  | { status: "idle" | "success" }
  // React resets the form after an action, so the values come back to refill it.
  | { status: "invalid" | "limited" | "error"; values: LeadValues; invalid: LeadField[] };

const contextSchema = z.object({ vendorId: z.uuid(), locale: z.enum(routing.locales) });
const requestId = z.uuid().optional().catch(undefined);

export async function submitLead(
  vendorId: string,
  locale: string,
  _previous: LeadFormState,
  formData: FormData,
): Promise<LeadFormState> {
  const values = leadValuesFrom(formData);

  // Honeypot: people never see this field, form-filling bots do. Pretend it worked.
  if (formData.get("company")) return { status: "success" };

  const context = contextSchema.safeParse({ vendorId, locale });
  if (!context.success) return { status: "error", values, invalid: [] };

  try {
    const outcome = await createLead(
      // Made by the form, see LeadDialog: the same request sent twice is saved once.
      { ...context.data, id: requestId.parse(formData.get("requestId") || undefined), values },
      saltedHash(clientIp(await headers())),
    );
    switch (outcome.status) {
      case "sent":
        return { status: "success" };
      case "invalid":
        return { status: "invalid", values, invalid: outcome.invalid };
      case "limited":
        return { status: "limited", values, invalid: [] };
      default:
        return { status: "error", values, invalid: [] };
    }
  } catch (error) {
    Sentry.captureException(error);
    return { status: "error", values, invalid: [] };
  }
}
