import { expect, test, type Page } from "@playwright/test";
import en from "../messages/en.json";
import hy from "../messages/hy.json";
import ru from "../messages/ru.json";

const MESSAGES = { en, hy, ru };

// Offline support: the service worker (src/app/sw.js) and what the pages show without a connection.
// Runs against the production build the config starts: the worker is off in `next dev`.

// Playwright emulates the network for service workers, and routes their requests, only in Chromium.
test.skip(({ browserName }) => browserName !== "chromium", "service workers are driven in Chromium only");

// A published invitation: CI seeds e2e/seed.sql into its throwaway database. Locally, point this at
// one that exists: E2E_INVITATION_SLUG=<slug> npx playwright test e2e/offline.spec.ts
const INVITATION = `/i/${process.env.E2E_INVITATION_SLUG ?? "e2e-offline"}`;

// How the worker answered this page, as OfflineSupport reads it to count offline use.
function servedFromWorker(page: Page) {
  return page.evaluate(
    () =>
      (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming).serverTiming.find(
        (timing) => timing.name === "sw",
      )?.description ?? null,
  );
}

// The worker controls the page and has stored it: from here on it opens without a connection. Set by
// OfflineSupport once the worker answers, so its registration is done by then too.
async function waitForOfflineCopy(page: Page) {
  await expect(page.locator('html[data-offline="saved"]')).toBeAttached({ timeout: 15_000 });
}

test("a page visited once opens without a connection", async ({ page, context }) => {
  // A page served network first: it counts the vendors. FAQ and the like open from the cache even
  // online (e2e/offline-cache.spec.ts).
  await page.goto("/en/about");
  const title = await page.getByRole("heading", { level: 1 }).textContent();
  await waitForOfflineCopy(page);

  await context.setOffline(true);
  await page.reload();

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title ?? "");
  expect(await servedFromWorker(page)).toBe("cache");
  // The banner says the page is a copy, and how old: "… saved 1 minute ago."
  const [before] = en.Offline.bannerCached.split("{age}");
  await expect(page.getByRole("status").filter({ hasText: before! })).toContainText("minute ago");
});

test("a page never visited shows the offline page in its language", async ({ page, context }) => {
  await page.goto("/ru");
  await waitForOfflineCopy(page);

  await context.setOffline(true);
  await page.goto("/ru/contacts");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(ru.Offline.title);
  await expect(page.getByRole("link", { name: ru.Offline.home })).toBeVisible();
  expect(await servedFromWorker(page)).toBe("fallback");
  // Its scripts were stored with it: the page comes alive, and the header shows its sign-in link
  // instead of the placeholder it renders until then.
  await expect(page.getByRole("banner").getByRole("link", { name: ru.Header.nav.login })).toBeVisible();
});

test("sign-in pages are never stored", async ({ page, context }) => {
  await page.goto("/en");
  await waitForOfflineCopy(page);
  await page.goto("/en/login");

  await context.setOffline(true);
  await page.reload();

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(en.Offline.title);
});

test("the banner says when the connection is gone and goes when it is back", async ({ page, context }) => {
  await page.goto("/en");
  await waitForOfflineCopy(page);
  const banner = page.getByRole("status").filter({ hasText: en.Offline.banner });

  await context.setOffline(true);
  await expect(banner).toBeVisible();

  await context.setOffline(false);
  await expect(banner).toBeHidden({ timeout: 15_000 });
});

test.describe("invitation", () => {
  test.beforeEach(async ({ request }) => {
    const response = await request.get(INVITATION);
    test.skip(
      response.status() === 404,
      `no invitation at ${INVITATION}: seed e2e/seed.sql or set E2E_INVITATION_SLUG`,
    );
  });

  test("is saved on the first visit and opens without a connection", async ({ page, context }) => {
    await page.goto(INVITATION);
    const names = await page.getByRole("heading", { level: 1 }).textContent();
    await expect(page.locator('footer [role="status"][data-state="saved"]')).toBeVisible({ timeout: 15_000 });
    // The worker takes over the first visit without reloading the page under the guest.
    expect(
      await page.evaluate(() => (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming).type),
    ).toBe("navigate");

    await context.setOffline(true);
    await page.reload();

    await expect(page.getByRole("heading", { level: 1 })).toHaveText(names ?? "");
    // Its scripts run from the cache too: the card hears back from the worker.
    await expect(page.locator('footer [role="status"][data-state="saved"]')).toBeVisible({ timeout: 15_000 });
  });

  test("survives a deploy", async ({ page, context }) => {
    // Chromium hands over to a new worker, even one told to skip waiting, only once the old one has no
    // request in flight. On the CI runner Next's image optimizer never answered one of the home page's
    // pictures, which held the old worker forever; this test is about pages and scripts, so pictures
    // stay out of it.
    await context.route("**/_next/image**", (route) => route.abort());

    await page.goto(INVITATION);
    const names = await page.getByRole("heading", { level: 1 }).textContent();
    await expect(page.locator('footer [role="status"][data-state="saved"]')).toBeVisible({ timeout: 15_000 });

    await page.goto("/en");
    await waitForOfflineCopy(page);

    // A deploy, as the browser sees it: a worker of another build. Playwright cannot rewrite the worker
    // script, so the test registers it under a build name of its own (see src/app/sw.js/worker.js).
    await page.evaluate(async () => {
      await navigator.serviceWorker.register("/sw.js?build=e2e-next", { scope: "/" });
    });
    const toast = page.getByRole("status").filter({ hasText: en.Offline.updateAvailable });
    await expect(toast).toBeVisible({ timeout: 15_000 });
    await toast.getByRole("button", { name: en.Offline.update }).click();

    // The new build's worker is in charge; taking over, it dropped the previous build's pages.
    await expect
      .poll(
        // The page reloads under the new worker: an evaluation cut short by it is asked again.
        () => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL ?? "").catch(() => ""),
        { timeout: 15_000 },
      )
      .toContain("build=e2e-next");

    await context.setOffline(true);
    await page.goto(INVITATION);

    await expect(page.getByRole("heading", { level: 1 })).toHaveText(names ?? "");
  });

  test("an answer sent without a connection says it will wait for one", async ({ page, context }) => {
    await page.goto(INVITATION);
    await waitForOfflineCopy(page);
    test.skip((await page.locator("form").count()) === 0, "this invitation takes no more answers");

    const lang = (await page.locator("html").getAttribute("lang")) as keyof typeof MESSAGES;
    // With the worker in charge the answer waits on the device (e2e/outbox.spec.ts), and says so.
    const note = page.getByRole("status").filter({ hasText: MESSAGES[lang].Invitation.rsvp.offlineQueued });
    await expect(note).toBeHidden();

    await context.setOffline(true);
    await expect(note).toBeVisible();
  });
});
