"use client";

import type { ReactNode } from "react";
import { clearLocalEdits } from "@/features/invitations/local-draft";

// A plain form POST to /api/auth/signout (see the route for why it is not a Server Action). On its
// way out it forgets what this browser kept for the account: unsaved invitation edits here, and in
// the service worker the stored pages and the send queue's account operations (it sees the POST).
export function SignOutForm({
  locale,
  className,
  children,
}: {
  locale: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <form method="post" action="/api/auth/signout" onSubmit={clearLocalEdits} className={className}>
      <input type="hidden" name="locale" value={locale} />
      {children}
    </form>
  );
}
