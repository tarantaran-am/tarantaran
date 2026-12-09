// A vendor's personal link to their card: /claim/<token>. Also used in the browser, so no server imports.

// 32 hex characters, as both the database default and newClaimToken make them.
const TOKEN = /^[0-9a-f]{32}$/;

export function isClaimToken(value: string | null | undefined): value is string {
  return typeof value === "string" && TOKEN.test(value);
}

// The link the admin sends opens in Armenian, like the message; the page has the language switcher.
export function claimUrl(siteUrl: string, token: string, locale = "hy"): string {
  return `${siteUrl.replace(/\/$/, "")}/${locale}/claim/${token}`;
}

// What the admin pastes into a chat: "you can edit your page yourself by this link (open it in Safari
// or Chrome, not in Instagram)". Signing in does not work in apps' own browsers (see in-app-browser.ts).
export function claimMessage(url: string): string {
  return `կարող եք ինքներդ խմբագրել Ձեր էջը այս հղումով\n(բացեք Safari-ով կամ Chrome-ով, ոչ Instagram-ում)\n${url}`;
}

// The token, kept through signing in, which leaves the site for Google or an email and comes back,
// so the vendor lands back on their link. An hour, like the role chosen before signing in.
export const CLAIM_COOKIE = "tt_claim";
export const CLAIM_COOKIE_MAX_AGE_SECONDS = 60 * 60;
