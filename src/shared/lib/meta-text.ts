import { BRAND } from "@/shared/config/site";

// What search results show before they cut the text off: about 60 characters of a title and 155 of a description.
export const TITLE_MAX = 60;
export const DESCRIPTION_MAX = 155;

// Shortened at a word boundary, with "…" inside the limit. Line breaks and double spaces become one space.
export function clipText(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  // A cut that fell inside a word goes back to the space before it.
  const words = clean[max - 1] === " " || lastSpace <= 0 ? cut : cut.slice(0, lastSpace);
  return `${words.replace(/[\s.,:;!?՝։․–—-]+$/u, "")}…`;
}

// A description that ends with a call to action: the text gives way, the call always stays whole.
// `stop` ends a text that has no punctuation of its own ("." or the Armenian "։").
export function withCallToAction(text: string, call: string, stop = "."): string {
  const room = DESCRIPTION_MAX - call.length - 1;
  // One character is kept for the stop.
  const body = clipText(text, room - 1);
  if (!body) return call;
  return `${/[\p{L}\p{N})»”"]$/u.test(body) ? body + stop : body} ${call}`;
}

// The layout adds the brand after a title ("… — Taran Taran"); a title it would make too long goes without it.
export function titleWithinLimit(title: string): string | { absolute: string } {
  return `${title} — ${BRAND}`.length > TITLE_MAX ? { absolute: title } : title;
}
