// Reports every page of the live sitemap to Yandex once, in the languages it accepts. Admin edits report their own
// pages (src/features/seo/announce.ts); this is for pages that existed before that, or after a change to all of them.
// `npm run indexnow` only shows what would go, `npm run indexnow -- --send` sends it.
import { INDEXNOW_KEY, INDEXNOW_LOCALES, submitToIndexNow } from "../src/features/seo/indexnow";

const SITE = "https://www.tarantaran.am";

async function readText(path: string): Promise<string> {
  const response = await fetch(new URL(path, SITE));
  if (!response.ok) throw new Error(`${path} answered ${response.status}`);
  return response.text();
}

async function main() {
  const sitemap = await readText("/sitemap.xml");
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map(([, url]) => url!)
    .filter((url) => INDEXNOW_LOCALES.some((locale) => locale === new URL(url).pathname.split("/")[1]));
  console.log(`${urls.length} pages (${INDEXNOW_LOCALES.join(", ")}), from ${urls[0]} to ${urls.at(-1)}`);

  if (!process.argv.includes("--send")) {
    console.log("Nothing sent. To send: npm run indexnow -- --send");
    return;
  }

  // Yandex reads the key from the site, so it has to be deployed first.
  if ((await readText(`/${INDEXNOW_KEY}.txt`)).trim() !== INDEXNOW_KEY) throw new Error("The key file is wrong");
  await submitToIndexNow(urls);
  console.log("Sent.");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
