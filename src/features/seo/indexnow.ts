import type { Locale } from "@/shared/model/types";

// IndexNow: the site tells search engines which pages changed instead of waiting for a crawler to come by.
// Yandex and Bing take part and pass addresses on to each other; Google does not.
// https://yandex.com/support/webmaster/en/indexing-options/index-now

const ENDPOINT = "https://yandex.com/indexnow";

// Proves the request comes from the site's owner: the same text is served at /<key>.txt from public/. Not a secret.
export const INDEXNOW_KEY = "b6534d09f9ef82bc860566eeedf519a5";

// No Armenian: Yandex drops those pages from its search as "low-value or low-demand" almost without exception.
export const INDEXNOW_LOCALES: readonly Locale[] = ["ru", "en"];

// Full addresses, all on one host, at most 10,000 at a time.
export async function submitToIndexNow(urls: string[]): Promise<void> {
  const [first] = urls;
  if (!first) return;

  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: new URL(first).host, key: INDEXNOW_KEY, urlList: urls }),
    signal: AbortSignal.timeout(10_000),
  });
  // 202 is a success too: accepted, the key is still being checked.
  if (!response.ok) throw new Error(`IndexNow submit failed: ${response.status} ${await response.text()}`);
}
