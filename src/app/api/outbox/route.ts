import * as Sentry from "@sentry/nextjs";
import { z } from "zod";
import { getAccount } from "@/features/auth/dal";
import { removeFavoriteRow, saveFavorite } from "@/features/favorites/save";
import { draftShapeSchema } from "@/features/invitations/content";
import { answerInvitation, rsvpAnswerSchema } from "@/features/invitations/rsvp";
import { writeInvitation } from "@/features/invitations/save";
import type { LeadValues } from "@/features/vendor/lead-form";
import { createLead } from "@/features/vendor/lead";
import { routing } from "@/i18n/routing";
import { clientIp } from "@/shared/lib/client-ip";
import { saltedHash } from "@/shared/lib/salted-hash";

// Where the device's send queue delivers what was done without a connection (src/app/sw.js/outbox.js
// sends, src/shared/lib/outbox.ts fills it). A stable address rather than Server Actions: the worker
// sends long after the page that queued it, possibly to a newer deploy, whose actions have other ids.
// Each operation carries an id made on the device, so one that arrives twice changes things once.
//
// Answers, for the worker to act on:
//   200 { status: "sent" }            done (also when it was done before)
//   200 { status: <anything else> }   refused for good: invalid, closed, limited, missing, forbidden,
//                                     conflict (with the server's version); shown to the visitor
//   401                               needs signing in again; kept until then
//   400, 403                          malformed or from another site; dropped
//   5xx                               tried again later

const text = z.string().max(2000);

const operationSchema = z.discriminatedUnion("type", [
  z.object({
    id: z.uuid(),
    type: z.literal("rsvp"),
    payload: z.object({ slug: z.string().max(100), answer: z.unknown() }),
  }),
  z.object({
    id: z.uuid(),
    type: z.literal("lead"),
    payload: z.object({
      vendorId: z.uuid(),
      locale: z.enum(routing.locales),
      values: z.object({
        name: text,
        phoneCountry: text,
        phone: text,
        eventDate: text,
        message: text,
        whatsapp: z.boolean(),
        telegram: z.boolean(),
      }) satisfies z.ZodType<LeadValues>,
    }),
  }),
  z.object({
    id: z.uuid(),
    type: z.literal("favorite"),
    payload: z.object({ vendorId: z.uuid(), saved: z.boolean() }),
  }),
  z.object({
    id: z.uuid(),
    type: z.literal("invitation"),
    payload: z.object({
      invitationId: z.uuid(),
      draft: draftShapeSchema,
      base: draftShapeSchema.optional(),
      force: z.boolean().optional(),
    }),
  }),
]);

type Operation = z.infer<typeof operationSchema>;
type Answer = { status: string; [key: string]: unknown };

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function POST(request: Request) {
  // Browsers send Origin on every POST, the worker's included: other sites can't submit for their visitors.
  const origin = request.headers.get("origin");
  if (!origin || URL.parse(origin)?.host !== request.headers.get("host")) {
    return new Response(null, { status: 403 });
  }

  const parsed = operationSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ status: "invalid" }, { status: 400, headers: NO_STORE });

  try {
    const answer = await perform(parsed.data, request);
    if (!answer) return Response.json({ status: "auth" }, { status: 401, headers: NO_STORE });
    return Response.json(answer, { headers: NO_STORE });
  } catch (error) {
    Sentry.captureException(error, { tags: { area: "outbox" }, extra: { type: parsed.data.type } });
    return Response.json({ status: "error" }, { status: 503, headers: NO_STORE });
  }
}

// null: the operation belongs to an account and nobody is signed in.
async function perform(operation: Operation, request: Request): Promise<Answer | null> {
  const visitorHash = () => saltedHash(clientIp(request.headers));

  switch (operation.type) {
    case "rsvp": {
      const answer = rsvpAnswerSchema.safeParse(operation.payload.answer);
      if (!answer.success) return { status: "invalid" };
      const status = await answerInvitation(operation.payload.slug, answer.data, {
        id: operation.id,
        visitorHash: visitorHash(),
      });
      return { status };
    }
    case "lead":
      return createLead({ id: operation.id, ...operation.payload }, visitorHash());
    case "favorite": {
      const account = await getAccount();
      if (!account) return null;
      if (account.role !== "couple") return { status: "forbidden" };
      const { vendorId, saved } = operation.payload;
      await (saved ? saveFavorite : removeFavoriteRow)(account.id, vendorId);
      return { status: "sent" };
    }
    case "invitation": {
      const account = await getAccount();
      if (!account) return null;
      const { invitationId, draft, base, force } = operation.payload;
      return writeInvitation(account, invitationId, draft, { base, force });
    }
  }
}
