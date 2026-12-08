"use server";

import { headers } from "next/headers";
import * as Sentry from "@sentry/nextjs";
import { z } from "zod";
import { clientIp } from "@/shared/lib/client-ip";
import { saltedHash } from "@/shared/lib/salted-hash";
import { answerInvitation, rsvpAnswerSchema } from "./rsvp";

export type RsvpState = { status: "idle" | "sent" | "invalid" | "limited" | "closed" | "error" };

const requestId = z.uuid().optional().catch(undefined);

export async function submitRsvp(slug: string, _previous: RsvpState, formData: FormData): Promise<RsvpState> {
  // Honeypot: people never see this field, form-filling bots do. Pretend it worked.
  if (formData.get("website")) return { status: "sent" };

  const parsed = rsvpAnswerSchema.safeParse({
    name: formData.get("name") ?? "",
    attending: formData.get("attending") ?? "",
    guests: formData.get("guests") ?? "1",
    comment: formData.get("comment") ?? "",
  });
  if (!parsed.success) return { status: "invalid" };

  try {
    const status = await answerInvitation(slug, parsed.data, {
      // Made by the form, see RsvpForm: the same answer sent twice is saved once.
      id: requestId.parse(formData.get("requestId") || undefined),
      visitorHash: saltedHash(clientIp(await headers())),
    });
    return { status };
  } catch (error) {
    Sentry.captureException(error);
    return { status: "error" };
  }
}
