"use server";

import { headers } from "next/headers";
import * as Sentry from "@sentry/nextjs";
import { z } from "zod";
import { routing } from "@/i18n/routing";
import { clientIp } from "@/shared/lib/client-ip";
import { saltedHash } from "@/shared/lib/salted-hash";
import { createClaimRequest } from "./request";
import { claimRequestValuesFrom, type ClaimRequestField, type ClaimRequestValues } from "./request-form";

export type ClaimRequestFormState =
  | { status: "idle" | "success" | "unavailable" }
  // React resets the form after an action, so the values come back to refill it.
  | { status: "invalid" | "limited" | "error"; values: ClaimRequestValues; invalid: ClaimRequestField[] };

const contextSchema = z.object({ vendorId: z.uuid(), locale: z.enum(routing.locales) });

export async function submitClaimRequest(
  vendorId: string,
  locale: string,
  _previous: ClaimRequestFormState,
  formData: FormData,
): Promise<ClaimRequestFormState> {
  const values = claimRequestValuesFrom(formData);

  // Honeypot: people never see this field, form-filling bots do. Pretend it worked.
  if (formData.get("company")) return { status: "success" };

  const context = contextSchema.safeParse({ vendorId, locale });
  if (!context.success) return { status: "error", values, invalid: [] };

  try {
    const outcome = await createClaimRequest({ ...context.data, values }, saltedHash(clientIp(await headers())));
    switch (outcome.status) {
      case "sent":
        return { status: "success" };
      case "unavailable":
        return { status: "unavailable" };
      case "invalid":
        return { status: "invalid", values, invalid: outcome.invalid };
      case "limited":
        return { status: "limited", values, invalid: [] };
    }
  } catch (error) {
    Sentry.captureException(error);
    return { status: "error", values, invalid: [] };
  }
}
