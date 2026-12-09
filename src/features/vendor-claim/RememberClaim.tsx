"use client";

import { useEffect } from "react";
import { CLAIM_COOKIE, CLAIM_COOKIE_MAX_AGE_SECONDS } from "./token";

// Set when the claim page offers to sign in, so signing in brings the vendor back to it.
export function RememberClaim({ token }: { token: string }) {
  useEffect(() => {
    document.cookie = `${CLAIM_COOKIE}=${token}; path=/; max-age=${CLAIM_COOKIE_MAX_AGE_SECONDS}; samesite=lax`;
  }, [token]);
  return null;
}
