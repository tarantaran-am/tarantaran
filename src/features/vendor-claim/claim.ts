import "server-only";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import * as Sentry from "@sentry/nextjs";
import type { Account, Category, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/shared/lib/db";
import type { AuthUser } from "@/features/auth/dal";
import { CARD_SELECT, approvedApplicationFromCard } from "@/features/vendor-application/card";
import { CLAIM_COOKIE, isClaimToken } from "./token";

// Same shape as the database default: 32 hex characters.
export function newClaimToken(): string {
  return randomBytes(16).toString("hex");
}

const PREVIEW_SELECT = {
  id: true,
  nameHy: true,
  nameRu: true,
  nameEn: true,
  category: true,
  photos: {
    where: { isApproved: true },
    orderBy: [{ isCover: "desc" }, { sortOrder: "asc" }, { id: "asc" }],
    take: 1,
    select: { blobUrl: true },
  },
} satisfies Prisma.VendorSelect;

export type ClaimPreview = { name: string; category: Category; cover: string | null };

// What the page shows for a link: the card to take over, or why it can't be taken by this account.
// "couple": the account is a couple's; "taken": it already has an application or a card of its own.
export type ClaimView = { kind: "invalid" } | { kind: "couple" | "taken" | "ready"; card: ClaimPreview };

export async function getClaimView(token: string, account: Account | null, locale: string): Promise<ClaimView> {
  if (!isClaimToken(token)) return { kind: "invalid" };
  const vendor = await prisma.vendor.findUnique({ where: { claimToken: token }, select: PREVIEW_SELECT });
  if (!vendor) return { kind: "invalid" };

  const localName = locale === "hy" ? vendor.nameHy : locale === "en" ? vendor.nameEn : null;
  const card = {
    name: localName?.trim() || vendor.nameRu,
    category: vendor.category,
    cover: vendor.photos[0]?.blobUrl ?? null,
  };
  if (account?.role === "couple") return { kind: "couple", card };
  if (account) {
    const application = await prisma.vendorApplication.findUnique({
      where: { accountId: account.id },
      select: { id: true },
    });
    if (application) return { kind: "taken", card };
  }
  return { kind: "ready", card };
}

// Makes the card the signed-in person's: a vendor account is created if they have none yet, the card
// becomes their approved application, and the link stops working. False if any of that is not allowed
// any more, e.g. someone else used the link a moment earlier: the page then says why.
export async function claimVendor(user: AuthUser, token: string, locale: string): Promise<boolean> {
  if (!isClaimToken(token)) return false;
  try {
    return await prisma.$transaction(async (tx) => {
      const card = await tx.vendor.findUnique({ where: { claimToken: token }, select: CARD_SELECT });
      if (!card) return false;
      const account = await tx.account.upsert({
        where: { id: user.id },
        create: { id: user.id, email: user.email, name: user.name, role: "vendor", locale },
        update: {},
        select: { id: true, role: true, application: { select: { id: true } } },
      });
      if (account.role !== "vendor" || account.application) return false;

      // Only one of two simultaneous claims clears the token; the other finds nothing to update.
      const { count } = await tx.vendor.updateMany({
        where: { id: card.id, claimToken: token },
        data: { claimToken: null },
      });
      if (count === 0) return false;
      await tx.vendorApplication.create({
        data: { ...approvedApplicationFromCard(card), accountId: account.id, vendorId: card.id },
      });
      return true;
    });
  } catch (error) {
    Sentry.captureException(error);
    return false;
  }
}

// The link the person was signing in from, read once (see CLAIM_COOKIE).
export async function takeClaimToken(): Promise<string | null> {
  const store = await cookies();
  const token = store.get(CLAIM_COOKIE)?.value;
  store.delete(CLAIM_COOKIE);
  return isClaimToken(token) ? token : null;
}
