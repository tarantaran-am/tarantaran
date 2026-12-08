import "server-only";
import { revalidatePath } from "next/cache";
import type { Account, Invitation } from "@/generated/prisma/client";
import { prisma } from "@/shared/lib/db";
import {
  MAX_DRAFTS,
  draftFromInvitation,
  invitationContentSchema,
  saveDecision,
  startsAt,
  type DraftShape,
  type InvitationDraft,
  type InvitationField,
} from "./content";

// Saving the builder's form, shared by the Server Action (online) and /api/outbox (a save that waited
// for the connection on the device). Throws on database errors: the action reports them, the outbox
// tries again later.
export type SaveOutcome =
  | { status: "sent"; id: string }
  | { status: "invalid"; invalid: InvitationField[] }
  | { status: "limit" }
  | { status: "missing" }
  // Changed elsewhere since `base`: the invitation as it is now, for the couple to choose.
  | { status: "conflict"; server: InvitationDraft };

export async function writeInvitation(
  account: Pick<Account, "id">,
  id: string | null,
  draft: DraftShape,
  { base, force = false }: { base?: DraftShape; force?: boolean } = {},
): Promise<SaveOutcome> {
  const parsed = invitationContentSchema.safeParse(draft);
  if (!parsed.success) {
    return { status: "invalid", invalid: [...new Set(parsed.error.issues.map((i) => i.path[0] as InvitationField))] };
  }
  const { date, time, rsvpDeadline, ...content } = parsed.data;
  const data = {
    ...content,
    venueAddress: content.venueAddress ?? null,
    mapUrl: content.mapUrl ?? null,
    dressCode: content.dressCode ?? null,
    message: content.message ?? null,
    startsAt: startsAt({ date, time }),
    rsvpDeadline: rsvpDeadline ? new Date(`${rsvpDeadline}T00:00:00Z`) : null,
  };

  if (id) {
    const invitation = /^[0-9a-f-]{36}$/.test(id)
      ? await prisma.invitation.findFirst({ where: { id, accountId: account.id } })
      : null;
    if (!invitation) return { status: "missing" };
    const server = draftFromInvitation(invitation);
    const decision = saveDecision(server, draft, base, force);
    if (decision === "conflict") return { status: "conflict", server };
    if (decision === "write") {
      await prisma.invitation.update({ where: { id: invitation.id }, data });
      refreshPublicPage(invitation);
    }
    return { status: "sent", id: invitation.id };
  }

  if ((await prisma.invitation.count({ where: { accountId: account.id } })) >= MAX_DRAFTS) return { status: "limit" };
  const created = await prisma.invitation.create({ data: { ...data, accountId: account.id }, select: { id: true } });
  return { status: "sent", id: created.id };
}

// "layout" takes the share image under the page along with it, so the link preview updates too.
export function refreshPublicPage(invitation: Pick<Invitation, "slug">) {
  if (invitation.slug) revalidatePath(`/i/${invitation.slug}`, "layout");
}
