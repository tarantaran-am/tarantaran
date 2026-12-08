import { expect, test, type Page } from "@playwright/test";
import en from "../messages/en.json";

// The offline page (src/app/[locale]/offline): shown for a page never saved, it lists what this device
// keeps, which surely opens without a connection. Runs against the production build the config starts:
// the worker is off in `next dev`.

// Playwright emulates the network for service workers, and routes their requests, only in Chromium.
test.skip(({ browserName }) => browserName !== "chromium", "service workers are driven in Chromium only");

// A published invitation: CI seeds e2e/seed.sql into its throwaway database. Locally, point this at
// one that exists: E2E_INVITATION_SLUG=<slug> npx playwright test e2e/offline-page.spec.ts
const INVITATION = `/i/${process.env.E2E_INVITATION_SLUG ?? "e2e-offline"}`;

function servedFromWorker(page: Page) {
  return page.evaluate(
    () =>
      (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming).serverTiming.find(
        (timing) => timing.name === "sw",
      )?.description ?? null,
  );
}

// The worker controls the page and has stored it (see OfflineSupport).
async function waitForOfflineCopy(page: Page) {
  await expect(page.locator('html[data-offline="saved"]')).toBeAttached({ timeout: 15_000 });
}

test("lists the saved pages and invitations, and opens them from the cache", async ({ page, context, request }) => {
  const response = await request.get(INVITATION);
  test.skip(response.status() === 404, `no invitation at ${INVITATION}: seed e2e/seed.sql or set E2E_INVITATION_SLUG`);

  await page.goto("/en/faq");
  await waitForOfflineCopy(page);
  await page.goto(INVITATION);
  // The couple's names: an invitation's title has no site name after it.
  const names = await page.title();
  await waitForOfflineCopy(page);

  await context.setOffline(true);
  await page.goto("/en/about");
  expect(await servedFromWorker(page)).toBe("fallback");

  const saved = page.getByRole("region", { name: en.Offline.savedTitle });
  // Invitations come first; pages go by their own title, without " — Taran Taran".
  await expect(saved.getByRole("link").first()).toContainText(names);
  await expect(saved.getByRole("link").first()).toContainText(en.Offline.savedInvitation);
  const faq = saved.getByRole("link", { name: en.FaqPage.metaTitle });
  await expect(faq).toContainText(/minutes? ago/);

  await faq.click();

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(en.FaqPage.title);
  expect(await servedFromWorker(page)).toBe("cache");
});
