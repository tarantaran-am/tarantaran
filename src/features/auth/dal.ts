import "server-only";
import { cache } from "react";
import { getLocale } from "next-intl/server";
import type { Account, AccountRole } from "@/generated/prisma/client";
import { redirect } from "@/i18n/navigation";
import { prisma } from "@/shared/lib/db";
import { savePendingFavorite } from "@/features/favorites/save";
import { takeClaimToken } from "@/features/vendor-claim/claim";
import { isClaimToken } from "@/features/vendor-claim/token";
import { rememberRole, takeSignupRole } from "./role-cookie";
import { createSupabaseServerClient } from "./supabase";

export type AuthUser = { id: string; email: string; name: string | null };

export function toAuthUser(id: string, email: string | undefined, metadata: Record<string, unknown> | undefined) {
  if (!email) return null;
  const name = metadata?.full_name ?? metadata?.name;
  return { id, email, name: typeof name === "string" && name.trim() ? name.trim() : null } satisfies AuthUser;
}

// Who is signed in, with Google or an email link. getClaims verifies the token instead of trusting the cookie.
export const getAuthUser = cache(async (): Promise<AuthUser | null> => {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  return toAuthUser(claims.sub, claims.email, claims.user_metadata);
});

// A sign-in only becomes an account once the person has picked couple or vendor.
export const getAccount = cache(async (): Promise<Account | null> => {
  const user = await getAuthUser();
  if (!user) return null;
  return prisma.account.findUnique({ where: { id: user.id } });
});

// Call at the top of every account page and server action, like requireAdmin in the admin.
export async function requireAccount(): Promise<Account> {
  const account = await getAccount();
  if (account) return account;
  const href = (await getAuthUser()) ? "/signup" : "/login";
  return redirect({ href, locale: await getLocale() });
}

// Keeps the role chosen first if the account already exists, e.g. after a double submit.
export function createAccount(user: AuthUser, role: AccountRole, locale: string): Promise<Account> {
  return prisma.account.upsert({
    where: { id: user.id },
    create: { id: user.id, email: user.email, name: user.name, role, locale },
    update: {},
  });
}

// Where a fresh sign-in lands: the account, or the role pick for someone who has none yet.
// The role is asked only after signing in, so one person can never end up with two of them; someone
// who came from the page for vendors has told us already, and their account is made right away.
// A heart pressed before signing in takes a couple back to the page they pressed it on, and a vendor
// who signed in from their personal link goes back to it to confirm the card is theirs. The link comes
// from the sign-in email's own URL (`claim`) when it opened in another browser, else from the cookie.
export async function afterSignInPath(user: AuthUser, locale: string, claim?: string | null): Promise<string> {
  const [signupRole, cookieClaim] = await Promise.all([takeSignupRole(), takeClaimToken()]);
  const claimToken = isClaimToken(claim) ? claim : cookieClaim;
  const account =
    (await prisma.account.findUnique({ where: { id: user.id }, select: { id: true, role: true } })) ??
    (signupRole && (await createAccount(user, signupRole, locale)));
  if (claimToken) {
    if (account) await rememberRole(account.role);
    return `/claim/${claimToken}`;
  }
  if (!account) return "/signup";
  await rememberRole(account.role);
  return (await savePendingFavorite(account.id, account.role)) ?? "/account";
}
