import { readFile } from "node:fs/promises";
import { join } from "node:path";

// The service worker (worker.js next to this file), with the build written into it. Built once per
// deploy; next.config.ts keeps browsers and CDNs from caching it.
export const dynamic = "force-static";

// The kill switch (NEXT_PUBLIC_SW_DISABLED=1, see src/shared/config/offline.ts): a worker that takes
// over at once, deletes the caches and unregisters itself. Served at the same address, it reaches
// browsers even through pages they stored, which would never load new code that unregisters.
const SELF_DESTRUCT = `
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith("tt-")).map((name) => caches.delete(name)));
    await self.registration.unregister();
  })());
});
`;

// worker.js first: outbox.js (the send queue) uses its report().
const PARTS = ["worker.js", "outbox.js"];

export async function GET() {
  const source =
    process.env.NEXT_PUBLIC_SW_DISABLED === "1"
      ? SELF_DESTRUCT
      : (await Promise.all(PARTS.map((part) => readFile(join(process.cwd(), "src/app/sw.js", part), "utf8"))))
          .join("\n")
          .replace("__APP_VERSION__", process.env.NEXT_PUBLIC_APP_VERSION ?? "dev");

  return new Response(source, { headers: { "Content-Type": "application/javascript; charset=utf-8" } });
}
