// Offline support for tarantaran: the service worker, served at /sw.js by route.ts next to it, which
// writes the build into it. Plain JS, as browsers run it: it is not bundled.
//
// Every deploy changes the script, so browsers install a new worker; the page decides when it takes
// over (see OfflineSupport), so a tab never mixes chunks of two builds. The address never changes, so
// a page stored by an older build cannot bring its own, older worker back.
//
// What is cached:
//   /_next/static/*        cache first: file names carry a content hash and never change
//   images, fonts, icons   cache first, capped, dropped after a month
//   pages and RSC payloads network first, the cache when the network is down (or too slow)
//   FAQ, contacts, legal,  the cache first, refreshed from the network behind it: they only change
//   blog                   with a deploy, and the pages cache is one per deploy
//   invitations (/i/...)   like pages, but in a cache of their own, together with everything the
//                          invitation loaded: it outlives deploys, because guests open it once and
//                          then again at the venue, often without signal, months later
//   /api/favorites         network first, in a cache of its own that signing out deletes: offline,
//                          the hearts of a couple's saved vendors would all show empty
// A page the server says is gone (404, 410) is dropped from the pages and invitations caches.
// Never touched: anything but GET, the rest of /api, /admin, sign-in and account pages, other origins.

// Tests stand in for a deploy by registering /sw.js?build=<name> (e2e/offline.spec.ts); pages always
// register plain /sw.js.
const VERSION = new URL(self.location.href).searchParams.get("build") || "__APP_VERSION__";

const PAGES = `tt-pages-${VERSION}`;
const STATIC = "tt-static";
const MEDIA = "tt-media";
const INVITES = "tt-invitations";
const META = "tt-meta";
// What belongs to the signed-in account. Not per deploy: it is data, not markup.
const PRIVATE = "tt-private";
const UPKEEP_KEY = "/__sw/upkeep";
const CACHES = [PAGES, STATIC, MEDIA, INVITES, META, PRIVATE];

const DAY = 24 * 60 * 60 * 1000;
// Entries past their age are deleted; past the count, the oldest go first. Static files only have
// the count: they are worth keeping as long as some cached page still points at them.
const POLICY = {
  [PAGES]: { maxEntries: 120, maxAge: 30 * DAY },
  [STATIC]: { maxEntries: 400 },
  [MEDIA]: { maxEntries: 250, maxAge: 30 * DAY },
  [INVITES]: { maxEntries: 300, maxAge: 180 * DAY },
  [PRIVATE]: { maxEntries: 5, maxAge: 30 * DAY },
};
const STAMP = "x-sw-cached-at";

const LOCALES = ["hy", "ru", "en"];
const DEFAULT_LOCALE = "hy";
const NETWORK_TIMEOUT_MS = 4000;

// Personal or one-off pages: never stored, never served from the cache.
const PRIVATE_PAGE = /^\/(?:hy|ru|en)\/(?:account|login|signup)(?:\/|$)/;
const BYPASS = /^\/(?:api|admin|monitoring|_vercel)(?:\/|$)/;
const MEDIA_FILE = /\.(?:png|jpe?g|webp|avif|gif|svg|ico|woff2?)$/i;
const INVITATION = /^\/i\/[^/]+\/?$/;
// Pages made of the messages and MDX files only, with nothing from the database or the visitor (the
// header learns who is signed in on the client): the network can only tell what this build's copy
// already says. Not /about: it counts the vendors.
const STATIC_PAGE = /^\/(?:hy|ru|en)\/(?:faq|contacts|privacy|terms|blog(?:\/[^/]+)?)$/;
const FAVORITES = "/api/favorites";

self.addEventListener("install", (event) => {
  event.waitUntil(storeOfflinePages());
});

// The page shown for pages never saved, one per locale, with its scripts and styles: nobody has
// loaded those yet, and without them the page would not come alive (the header's sign-in button stays
// a placeholder, the menu does not open). One that fails must not fail the install (the inline page in
// offlinePage() is the last resort); the hourly upkeep fetches what is missing, also after the month
// the pages cache keeps entries.
async function storeOfflinePages({ onlyMissing = false } = {}) {
  const cache = await caches.open(PAGES);
  await Promise.allSettled(
    LOCALES.map(async (locale) => {
      const path = `/${locale}/offline`;
      if (onlyMissing && (await cache.match(path))) return;
      const response = await fetch(path, { cache: "reload" });
      if (!response.ok) return;
      const html = await response.clone().text();
      await cache.put(path, stamped(response));
      const assets = new Set(html.match(/\/_next\/static\/[^"'\s\\)]+/g));
      await Promise.allSettled([...assets].map((asset) => warm(asset, null)));
    }),
  );
}

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      // Older builds' pages point at chunks of their own build: drop them. The rest stays.
      await Promise.all(
        names.filter((name) => name.startsWith("tt-") && !CACHES.includes(name)).map((name) => caches.delete(name)),
      );
      await self.clients.claim();
      await expire();
    })(),
  );
});

self.addEventListener("message", (event) => {
  const data = event.data || {};
  const reply = event.ports[0];
  if (data.type === "SKIP_WAITING") {
    self.skipWaiting();
  } else if (data.type === "CACHE_URLS" && Array.isArray(data.urls)) {
    // The first visit loads before the worker controls the page: the page hands over what it loaded,
    // and hears back whether the page itself is now stored.
    const pageUrl = data.urls[0];
    const target = event.source && INVITATION.test(new URL(event.source.url).pathname) ? INVITES : null;
    event.waitUntil(
      (async () => {
        const before = Boolean(pageUrl && (await caches.match(pageUrl)));
        await Promise.allSettled(data.urls.map((url) => warm(url, target)));
        const saved = Boolean(pageUrl && (await caches.match(pageUrl)));
        // `stored`: saved just now, on this visit, rather than kept from an earlier one.
        reply?.postMessage({ saved, stored: saved && !before });
      })(),
    );
  } else if (data.type === "CLEAR") {
    event.waitUntil(clearAll());
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;

  // Signing out: forget the pages this browser stored, whoever they were stored for, and the account's
  // favourites. Invitations are public and stay.
  if (request.method === "POST" && url.pathname === "/api/auth/signout") {
    event.waitUntil(Promise.all([caches.delete(PAGES), caches.delete(PRIVATE)]));
    return;
  }

  // HEAD is how Next.js checks connectivity while offline: it must reach the network for real.
  if (request.method !== "GET" || request.headers.has("range")) return;
  // The only /api answer kept: the hearts read it on every page. Not a page, so no Server-Timing.
  if (url.pathname === FAVORITES) {
    event.respondWith(networkFirst(request, url, PRIVATE, false));
    return;
  }
  if (BYPASS.test(url.pathname)) return;
  if (PRIVATE_PAGE.test(url.pathname)) {
    // Never stored; without a connection, the offline page rather than the browser's error.
    if (request.mode === "navigate") event.respondWith(fetch(request).catch(() => offlinePage(url)));
    return;
  }

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(event, STATIC));
  } else if (url.pathname === "/_next/image" || MEDIA_FILE.test(url.pathname)) {
    event.respondWith(cacheFirst(event, MEDIA));
  } else if (url.pathname.startsWith("/_next/")) {
    return;
  } else if (request.mode === "navigate") {
    if (STATIC_PAGE.test(url.pathname)) event.respondWith(staleWhileRevalidate(event, url));
    else event.respondWith(networkFirst(request, url, INVITATION.test(url.pathname) ? INVITES : PAGES, true));
    event.waitUntil(upkeep());
  } else if (request.headers.get("RSC") === "1") {
    // Network first for a STATIC_PAGE too: a payload is cut for the page the tab comes from (it varies
    // on Next-Router-State-Tree), so a stored one seldom fits the next navigation anyway.
    event.respondWith(networkFirst(request, url, PAGES, false));
  }
});

// A copy from any of our caches; what an invitation loads is also pinned in the invitations cache, so
// that the static and media limits never take it away from under a saved invitation.
async function cacheFirst(event, cacheName) {
  const { request } = event;
  const target = (await fromInvitation(event)) ? INVITES : cacheName;
  const cached = await caches.match(request, { ignoreVary: true });
  if (cached) {
    // Cloned now: the page starts reading the body as soon as it gets the response.
    if (target === INVITES) event.waitUntil(pin(request, cached.clone()));
    return cached;
  }

  const response = await fetch(request);
  if (response.ok && response.type === "basic") event.waitUntil(put(target, request, response.clone()));
  return response;
}

async function networkFirst(request, url, cacheName, isPage) {
  const cache = await caches.open(cacheName);
  const network = fetch(request).then(async (response) => {
    if (keepable(response)) put(cacheName, request, response.clone());
    // Awaited: once the page shows the 404, no copy of it is left to open offline.
    else if (isPage && gone(response)) await forget(url);
    return response;
  });
  const fromCache = async () => {
    const cached = await cache.match(request);
    return cached && isPage ? servedFrom(cached, "cache") : cached;
  };
  try {
    return await withTimeout(network, NETWORK_TIMEOUT_MS, fromCache);
  } catch {
    const cached = await fromCache();
    if (cached) return cached;
    if (isPage) return offlinePage(url);
    return Response.error();
  }
}

// A STATIC_PAGE: this build's copy is as good as the network's, so it answers at once, and the network
// only refreshes it for next time. Without a copy, like any other page.
async function staleWhileRevalidate(event, url) {
  const { request } = event;
  const cached = await (await caches.open(PAGES)).match(request);
  if (!cached) return networkFirst(request, url, PAGES, true);

  event.waitUntil(
    fetch(request)
      .then(async (response) => {
        if (keepable(response)) await put(PAGES, request, response);
        else if (gone(response)) await forget(url);
      })
      // Offline: the copy is all there is.
      .catch(() => {}),
  );
  // "cache" tells the page the network let it down: it offers a reload and counts an offline visit.
  // Neither is true of a copy served on purpose, so online it is "swr"; offline it is "cache", and the
  // banner says how old the copy is. Decided by navigator.onLine, as the refresh's outcome comes too
  // late for the header.
  return servedFrom(cached, self.navigator.onLine ? "swr" : "cache");
}

// Redirects (a locale switch, a sign-in wall) and errors are not worth keeping.
function keepable(response) {
  return response.ok && response.type === "basic" && !response.redirected;
}

// A page taken down: an invitation the couple unpublished, a vendor removed. Its copy would otherwise
// keep opening offline for as long as the cache keeps it, half a year for an invitation.
function gone(response) {
  return response.status === 404 || response.status === 410;
}

// Every copy of the page, whatever its query: a link opened from a messenger carries one of its own
// (?fbclid=...), and the RSC payloads stored for the page differ from it only by theirs (?_rsc=...).
async function forget(url) {
  await Promise.all(
    [INVITES, PAGES].map(async (name) =>
      (await caches.open(name)).delete(url.href, { ignoreSearch: true, ignoreVary: true }),
    ),
  );
}

// Tells the page where it came from, in a header it can read: performance.getEntriesByType("navigation")
// [0].serverTiming. `sw;desc=` is
//   cache     a stored copy, as the network was down or too slow
//   swr       a stored copy of a STATIC_PAGE, answered at once while online (see staleWhileRevalidate)
//   fallback  the offline page, for a page never stored
// OfflineSupport counts the "cache" and "fallback" ones, and offers a reload for a "cache" one online.
// A copy also says when it was stored (`sw-stored`), for the banner's "saved 3 hours ago".
function servedFrom(response, source) {
  const headers = new Headers(response.headers);
  const storedAt = response.headers.get(STAMP);
  headers.set("Server-Timing", `sw;desc=${source}` + (storedAt ? `, sw-stored;desc=${storedAt}` : ""));
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

// Gives the network `ms` to answer; past that, a cached copy wins if there is one, and the network
// response, when it comes, still refreshes the cache.
function withTimeout(promise, ms, fromCache) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(async () => {
      const cached = await fromCache();
      if (cached && !settled) {
        settled = true;
        resolve(cached);
      }
    }, ms);
    promise.then(
      (response) => {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          resolve(response);
        }
      },
      (error) => {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          reject(error);
        }
      },
    );
  });
}

async function offlinePage(url) {
  const locale = LOCALES.find((l) => url.pathname === `/${l}` || url.pathname.startsWith(`/${l}/`)) || DEFAULT_LOCALE;
  const cache = await caches.open(PAGES);
  // The installed site starts at "/", which the server redirects to a locale, and redirects are never
  // stored: offline, open the home page in whichever language was saved last instead.
  if (url.pathname === "/") {
    const homes = await Promise.all(LOCALES.map((l) => cache.match(`/${l}`)));
    const newest = homes.filter(Boolean).sort((a, b) => Number(b.headers.get(STAMP)) - Number(a.headers.get(STAMP)))[0];
    if (newest) return servedFrom(newest, "cache");
  }
  const page = (await cache.match(`/${locale}/offline`)) || (await cache.match(`/${DEFAULT_LOCALE}/offline`));
  if (page) return servedFrom(page, "fallback");

  return new Response(
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>Offline</title><body style="font-family:system-ui,sans-serif;padding:2rem;text-align:center">' +
      '<h1>Կապ չկա · Нет сети · Offline</h1><p><a href="">↻</a></p></body>',
    { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Server-Timing": "sw;desc=fallback" } },
  );
}

async function fromInvitation(event) {
  if (!event.clientId) return false;
  const client = await self.clients.get(event.clientId);
  return Boolean(client && INVITATION.test(new URL(client.url).pathname));
}

async function warm(href, target) {
  const url = new URL(href, self.location.origin);
  if (url.origin !== self.location.origin) return;
  if (BYPASS.test(url.pathname) || PRIVATE_PAGE.test(url.pathname)) return;

  let cacheName;
  let headers;
  if (url.pathname.startsWith("/_next/static/")) cacheName = STATIC;
  else if (url.pathname === "/_next/image" || MEDIA_FILE.test(url.pathname)) {
    cacheName = MEDIA;
    // Next.js picks the image format by Accept; without it the worker would get the original format.
    headers = { Accept: "image/avif,image/webp,image/*,*/*;q=0.8" };
  } else if (!url.pathname.startsWith("/_next/") && !url.search) cacheName = PAGES;
  else return;
  // A page must match on its Vary headers, or an RSC payload stored for the same address could do.
  const ignoreVary = cacheName !== PAGES;
  if (target) cacheName = target;

  const cached = await caches.match(url.href, { ignoreVary });
  if (cached) {
    if (cacheName === INVITES) await pin(url.href, cached);
    return;
  }
  const response = await fetch(url.href, { credentials: "same-origin", headers });
  if (response.ok && !response.redirected) await put(cacheName, url.href, response);
}

// Copies an entry into the invitations cache unless it is there already. `response` is the worker's
// own copy, not one handed to a page.
async function pin(request, response) {
  const cache = await caches.open(INVITES);
  if (await cache.match(request, { ignoreVary: true })) return;
  await put(INVITES, request, response);
}

async function put(cacheName, request, response) {
  try {
    const cache = await caches.open(cacheName);
    await cache.put(request, stamped(response));
    await trim(cache, POLICY[cacheName].maxEntries);
  } catch (error) {
    // The page still works, it just isn't saved; a full device is worth knowing about.
    report(error, { step: "put", cache: cacheName });
  }
}

// The Cache API keeps no dates: each stored response carries the time it was stored in a header.
function stamped(response) {
  const headers = new Headers(response.headers);
  headers.set(STAMP, String(Date.now()));
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

// cache.keys() lists entries in insertion order, so the first ones are the oldest.
async function trim(cache, limit) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - limit; i++) await cache.delete(keys[i]);
}

// At most once an hour, on a page visit: going through every entry is not free. The time of the last
// run is kept in a cache of its own, since the browser stops an idle worker within a minute.
async function upkeep() {
  const meta = await caches.open(META);
  const last = Number((await meta.match(UPKEEP_KEY))?.headers.get(STAMP));
  if (last && Date.now() - last < 60 * 60 * 1000) return;
  await meta.put(UPKEEP_KEY, stamped(new Response(null)));
  await expire();
  await storeOfflinePages({ onlyMissing: true });
}

async function expire() {
  await Promise.all(
    Object.entries(POLICY)
      .filter(([, policy]) => policy.maxAge)
      .map(async ([name, { maxAge }]) => {
        const cache = await caches.open(name);
        for (const request of await cache.keys()) {
          const response = await cache.match(request, { ignoreVary: true });
          const storedAt = Number(response?.headers.get(STAMP));
          if (storedAt && Date.now() - storedAt > maxAge) await cache.delete(request, { ignoreVary: true });
        }
      }),
  );
}

// Errors go to Sentry through a page: the worker has no SDK of its own. One tab hears of each, and
// each only once in the worker's life, so a full disk does not report on every image.
const reported = new Set();

async function report(error, context = {}) {
  const name = (error && error.name) || "Error";
  const message = (error && error.message) || String(error);
  // A fetch that fails without a connection is how offline looks, not a fault.
  if (name === "TypeError" && /fetch|network|load failed/i.test(message)) return;
  // Nor is a body cut off mid-download: cache.put() reads the whole response and Chrome then rejects
  // with a DOMException named NetworkError ("Cache.put() encountered a network error").
  if (name === "NetworkError") return;
  const key = `${name}: ${message}`;
  if (reported.has(key)) return;
  reported.add(key);
  const [client] = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  client?.postMessage({
    type: "SW_ERROR",
    error: { name, message, stack: error && error.stack },
    context: { ...context, version: VERSION },
  });
}

self.addEventListener("error", (event) => {
  report(event.error || event.message, { step: "uncaught" });
});
self.addEventListener("unhandledrejection", (event) => {
  report(event.reason, { step: "unhandled rejection" });
});

async function clearAll() {
  const names = await caches.keys();
  await Promise.all(names.filter((name) => name.startsWith("tt-")).map((name) => caches.delete(name)));
}
