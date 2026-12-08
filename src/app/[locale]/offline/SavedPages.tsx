"use client";

import { useEffect, useId, useState } from "react";
import { formatAge } from "@/shared/lib/offline-state";

// savedAt is a raw template with an {age} placeholder, filled in on the client.
export type SavedPagesLabels = {
  title: string;
  empty: string;
  savedAt: string;
  invitation: string;
};

type SavedPage = { href: string; title: string; age: number; isInvitation: boolean };

// The service worker's caches and the header it stamps each copy with (see src/app/sw.js/worker.js).
const PAGES_PREFIX = "tt-pages-";
const INVITES = "tt-invitations";
const STAMP = "x-sw-cached-at";
const INVITATION = /^\/i\/[^/]+\/?$/;
// Each title means reading a whole stored page.
const MAX_ENTRIES = 30;

// What surely opens without a connection: the invitations and pages this device keeps, read from Cache
// Storage, where the service worker put them. Any other link on the offline page may lead to it again.
export function SavedPages({
  locale,
  titleSuffix,
  labels,
}: {
  locale: string;
  titleSuffix: string;
  labels: SavedPagesLabels;
}) {
  const headingId = useId();
  const [pages, setPages] = useState<SavedPage[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    savedPages(locale, titleSuffix)
      .catch((): SavedPage[] => [])
      .then((found) => {
        if (!cancelled) setPages(found);
      });
    return () => {
      cancelled = true;
    };
  }, [locale, titleSuffix]);

  // The page is static, the same for everyone: what this device keeps is only known in the browser.
  if (!pages) return null;

  return (
    <section aria-labelledby={headingId} className="mt-12 max-w-2xl">
      <h2 id={headingId} className="mb-4 text-[10px] tracking-[0.22em] text-muted-foreground uppercase">
        {labels.title}
      </h2>
      {pages.length === 0 ? (
        <p className="text-sm text-muted-foreground">{labels.empty}</p>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-[20px] border border-border">
          {pages.map((page) => (
            <li key={page.href}>
              {/* A full page load, which the worker answers from the cache: a client-side transition
                  would ask the network for the page's RSC payload instead. */}
              <a
                href={page.href}
                className="flex flex-col gap-0.5 px-5 py-3 text-sm outline-none hover:bg-muted focus-visible:bg-muted sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
              >
                <span className="font-medium text-foreground">{page.title}</span>
                <span className="shrink-0 text-muted-foreground">
                  {page.isInvitation && `${labels.invitation} · `}
                  {labels.savedAt.replace("{age}", formatAge(page.age, locale))}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// Invitations first, whatever their language: they are what guests come back for at the venue. Then
// the site's pages in this page's language, newest first.
async function savedPages(locale: string, titleSuffix: string): Promise<SavedPage[]> {
  // Insecure origins and some private windows have no Cache Storage.
  if (!("caches" in window)) return [];
  const names = (await caches.keys()).filter((name) => name.startsWith(PAGES_PREFIX) || name === INVITES);

  const copies = new Map<string, { response: Response; storedAt: number; isInvitation: boolean }>();
  for (const name of names) {
    const cache = await caches.open(name);
    for (const request of await cache.keys()) {
      const { pathname, search } = new URL(request.url);
      const isInvitation = INVITATION.test(pathname);
      // A search string is an RSC payload, or a page whose copy only opens at that exact address.
      if (search || !(isInvitation || isPageOf(pathname, locale))) continue;
      const response = await cache.match(request);
      const storedAt = Number(response?.headers.get(STAMP));
      if (!response || !storedAt || !response.headers.get("content-type")?.startsWith("text/html")) continue;
      // A newer build's worker, installed and waiting, has a pages cache of its own.
      if ((copies.get(pathname)?.storedAt ?? 0) >= storedAt) continue;
      copies.set(pathname, { response, storedAt, isInvitation });
    }
  }

  const now = Date.now();
  const listed = [...copies]
    .sort(([, a], [, b]) => Number(b.isInvitation) - Number(a.isInvitation) || b.storedAt - a.storedAt)
    .slice(0, MAX_ENTRIES);
  return Promise.all(
    listed.map(async ([href, { response, storedAt, isInvitation }]) => ({
      href,
      title: titleOf(await response.text(), titleSuffix) || href,
      age: now - storedAt,
      isInvitation,
    })),
  );
}

// The site's pages in this language, but not the offline page itself.
function isPageOf(pathname: string, locale: string): boolean {
  return (pathname === `/${locale}` || pathname.startsWith(`/${locale}/`)) && pathname !== `/${locale}/offline`;
}

// The stored page's <title>, without the site's name that the root layout's title template adds.
function titleOf(html: string, suffix: string): string {
  const tag = /<title[^>]*>[\s\S]*?<\/title>/i.exec(html)?.[0];
  if (!tag) return "";
  // Parsed rather than cut out, so that &amp; and the like come out as text.
  const title = new DOMParser().parseFromString(tag, "text/html").title;
  return title.endsWith(suffix) ? title.slice(0, -suffix.length) : title;
}
