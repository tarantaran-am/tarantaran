"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/shared/lib/db";
import { requireAdmin } from "@/features/admin/auth/dal";

// "Ссылку отправил": the admin sent the card's personal link to the contact the card lists. A vendor not
// written to yet becomes "Написал, ждём ответа", as after any first message; no public page changes.
export async function markClaimRequestSent(requestId: string): Promise<void> {
  await requireAdmin();
  const request = await prisma.claimRequest.findUnique({
    where: { id: requestId },
    select: { vendorId: true, vendor: { select: { outreachStatus: true } } },
  });
  if (!request) return;

  await prisma.$transaction([
    // Every open request for the card is answered by the one link.
    prisma.claimRequest.updateMany({
      where: { OR: [{ id: requestId }, { vendorId: request.vendorId, status: "new" }] },
      data: { status: "sent", handledAt: new Date() },
    }),
    ...(request.vendor.outreachStatus === "not_contacted"
      ? [prisma.vendor.update({ where: { id: request.vendorId }, data: { outreachStatus: "awaiting_reply" } })]
      : []),
  ]);
  revalidatePath("/admin", "layout");
}

// Not the vendor, spam, or a repeat.
export async function rejectClaimRequest(requestId: string): Promise<void> {
  await requireAdmin();
  await prisma.claimRequest.updateMany({
    where: { id: requestId },
    data: { status: "rejected", handledAt: new Date() },
  });
  revalidatePath("/admin", "layout");
}

// Back to "Новый", for a press by mistake.
export async function reopenClaimRequest(requestId: string): Promise<void> {
  await requireAdmin();
  await prisma.claimRequest.updateMany({ where: { id: requestId }, data: { status: "new", handledAt: null } });
  revalidatePath("/admin", "layout");
}
