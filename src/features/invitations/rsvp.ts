import "server-only";
import { z } from "zod";
import { prisma } from "@/shared/lib/db";
import { MAX_GUESTS } from "./content";
import { getPublishedInvitation, isAcceptingAnswers } from "./queries";

// A guest's answer, shared by the Server Action (online) and /api/outbox (an answer given without a
// connection, sent later from the device).

// Per visitor and invitation: a family answering for each member fits, a script does not.
const LIMIT = { max: 15, windowMs: 60 * 60 * 1000 };

export const rsvpAnswerSchema = z.discriminatedUnion("attending", [
  z.object({
    name: z.string().trim().min(1).max(80),
    attending: z.literal("yes"),
    guests: z.coerce.number().int().min(1).max(MAX_GUESTS),
    comment: z.string().trim().max(500),
  }),
  z.object({
    name: z.string().trim().min(1).max(80),
    attending: z.literal("no"),
    comment: z.string().trim().max(500),
  }),
]);

export type RsvpAnswer = z.infer<typeof rsvpAnswerSchema>;
export type RsvpOutcome = "sent" | "limited" | "closed";

// `id` is made by the browser for each answer, so one that arrives twice (a retry after a lost reply,
// a queued answer sent again) is saved once. Throws on database errors.
export async function answerInvitation(
  slug: string,
  answer: RsvpAnswer,
  { id, visitorHash }: { id?: string; visitorHash: string },
): Promise<RsvpOutcome> {
  // Already saved: answered as it was then, even if answers have closed since or the limit is reached.
  if (id && (await prisma.rsvp.findUnique({ where: { id }, select: { id: true } }))) return "sent";

  const invitation = await getPublishedInvitation(slug);
  if (!invitation || !isAcceptingAnswers(invitation)) return "closed";

  const recent = await prisma.rsvp.count({
    where: { invitationId: invitation.id, visitorHash, createdAt: { gte: new Date(Date.now() - LIMIT.windowMs) } },
  });
  if (recent >= LIMIT.max) return "limited";

  await prisma.rsvp.createMany({
    data: [
      {
        ...(id && { id }),
        invitationId: invitation.id,
        name: answer.name,
        attending: answer.attending === "yes",
        guests: answer.attending === "yes" ? answer.guests : 0,
        comment: answer.comment || null,
        visitorHash,
      },
    ],
    // Two copies of one answer racing past the check above.
    skipDuplicates: true,
  });
  return "sent";
}
