// A vendor's personal link to their card: /claim/<token>. Also used in the browser, so no server imports.

// 32 hex characters, as both the database default and newClaimToken make them.
const TOKEN = /^[0-9a-f]{32}$/;

export function isClaimToken(value: string | null | undefined): value is string {
  return typeof value === "string" && TOKEN.test(value);
}

// The link opens in Armenian, like the message it is sent with; the page has the language switcher.
export function claimUrl(siteUrl: string, token: string): string {
  return `${siteUrl.replace(/\/$/, "")}/hy/claim/${token}`;
}

// What the admin pastes into WhatsApp or Telegram: "you can edit your page yourself by this link".
export function claimMessage(url: string): string {
  return `կարող եք ինքներդ խմբագրել Ձեր էջը այս հղումով\n${url}`;
}

// The token, kept through signing in, which leaves the site for Google or an email and comes back,
// so the vendor lands back on their link. An hour, like the role chosen before signing in.
export const CLAIM_COOKIE = "tt_claim";
export const CLAIM_COOKIE_MAX_AGE_SECONDS = 60 * 60;
