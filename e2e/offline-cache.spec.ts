import { expect, test, type Page } from "@playwright/test";
import en from "../messages/en.json";
import hy from "../messages/hy.json";

// What the service worker (src/app/sw.js) answers from its caches besides plain offline copies: pages
// that only change with a deploy, pages taken down, the couple's favourites. Runs against the
// production build, like e2e/offline.spec.ts, whose helpers are copied here.

// Playwright emulates the network for service workers, and routes their requests, only in Chromium.
test.skip(({ browserName }) => browserName !== "chromium", "service workers are driven in Chromium only");

// A published invitation: CI seeds e2e/seed.sql into its throwaway database. Locally, point this at
// one that exists: E2E_INVITATION_SLUG=<slug> npx playwright test e2e/offline-cache.spec.ts
const INVITATION = `/i/${process.env.E2E_INVITATION_SLUG ?? "e2e-offline"}`;

// How the worker answered this page, as OfflineSupport reads it.
function servedFromWorker(page: Page) {
  return page.evaluate(
    () =>
      (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming).serverTiming.find(
        (timing) => timing.name === "sw",
      )?.description ?? null,
  );
}

// The worker controls the page and has stored it. Set by OfflineSupport once the worker answers.
async function waitForOfflineCopy(page: Page) {
  await expect(page.locator('html[data-offline="saved"]')).toBeAttached({ timeout: 15_000 });
}

// What the hearts ask for, as the page asks; null when the request fails.
function favorites(page: Page) {
  return page.evaluate(async () => {
    const response = await fetch("/api/favorites").catch(() => null);
    return response && { status: response.status, body: (await response.json()) as unknown };
  });
}

test("a page that only changes with a deploy opens from the cache at once", async ({ page, context }) => {
  await page.goto("/en/faq");
  const title = await page.getByRole("heading", { level: 1 }).textContent();
  await waitForOfflineCopy(page);

  // Online, the stored copy answers and the network refreshes it behind the page. Nothing failed, so
  // the page offers no reload of a "saved copy".
  await page.reload();
  expect(await servedFromWorker(page)).toBe("swr");
  await waitForOfflineCopy(page);
  const [cachedCopy] = en.Offline.cachedCopy.split("{age}");
  await expect(page.getByRole("status").filter({ hasText: cachedCopy! })).toHaveCount(0);

  // Offline, the same copy is what there is, and the banner says how old it is.
  await context.setOffline(true);
  await page.reload();

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title ?? "");
  expect(await servedFromWorker(page)).toBe("cache");
  const [bannerCached] = en.Offline.bannerCached.split("{age}");
  await expect(page.getByRole("status").filter({ hasText: bannerCached! })).toContainText("minute ago");
});

test("the favourites answer without a connection", async ({ page, context }) => {
  await page.goto("/en");
  await waitForOfflineCopy(page);

  // Nobody is signed in: no favourites, but an answer all the same, and the worker keeps it.
  expect(await favorites(page)).toEqual({ status: 200, body: { ids: [] } });

  await context.setOffline(true);

  // Polled: the worker may still be writing the copy when the page already has its answer.
  await expect.poll(() => favorites(page)).toEqual({ status: 200, body: { ids: [] } });
});

test.describe("invitation", () => {
  test.beforeEach(async ({ request }) => {
    const response = await request.get(INVITATION);
    test.skip(
      response.status() === 404,
      `no invitation at ${INVITATION}: seed e2e/seed.sql or set E2E_INVITATION_SLUG`,
    );
  });

  test("taken down, no longer opens without a connection", async ({ page, context }) => {
    await page.goto(INVITATION);
    const names = await page.getByRole("heading", { level: 1 }).textContent();
    await waitForOfflineCopy(page);

    // The couple unpublishes it: the page itself answers 404. Only the page: its scripts and images, its
    // manifest (/i/<slug>/manifest) and RSC payloads (?_rsc=) are other addresses.
    const invitationPage = (url: URL) => url.pathname === INVITATION && !url.search;
    await context.route(invitationPage, (route) =>
      route.fulfill({
        status: 404,
        contentType: "text/html; charset=utf-8",
        body: "<!doctype html><title>Not found</title><h1>Not found</h1>",
      }),
    );
    const response = await page.reload();
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Not found");
    await context.unroute(invitationPage);

    await context.setOffline(true);
    await page.goto(INVITATION);

    // The offline page (in the site's default language: an invitation's address has none), not the copy.
    expect(await servedFromWorker(page)).toBe("fallback");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(hy.Offline.title);
    await expect(page.getByRole("heading", { level: 1 })).not.toHaveText(names ?? "");
  });
});
