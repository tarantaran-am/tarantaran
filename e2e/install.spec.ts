import { chromium, expect, test as base, type BrowserContext, type Page } from "@playwright/test";
import type { MetadataRoute } from "next";

// Installability, as Chrome judges it before it offers to install a site: the check DevTools and
// Lighthouse read too (Page.getInstallabilityErrors). For the site, and for an invitation, which a
// guest adds to the home screen as an app of its own (src/app/i/[slug]/manifest).

// Chrome never offers to install from an incognito profile, which is what a Playwright context is,
// and the headless shell Playwright runs by default has no such check at all. So these tests run full
// Chromium, on a profile of their own.
const test = base.extend<{ context: BrowserContext }>({
  // Named so that the React hooks lint rule does not take Playwright's `use` for React's.
  // The project's channel when it sets one (an installed Google Chrome, say), full Chromium otherwise.
  context: async ({ baseURL, headless, channel }, provide) => {
    const context = await chromium.launchPersistentContext("", { channel: channel ?? "chromium", baseURL, headless });
    await provide(context);
    await context.close();
  },
});

test.skip(({ browserName }) => browserName !== "chromium", "installability is Chrome's own check");

// A published invitation: CI seeds e2e/seed.sql into its throwaway database. Locally, point this at
// one that exists: E2E_INVITATION_SLUG=<slug> npx playwright test e2e/install.spec.ts
const INVITATION = `/i/${process.env.E2E_INVITATION_SLUG ?? "e2e-offline"}`;

// The worker controls the page and has stored it (see OfflineSupport): the page is as it will be.
async function waitForOfflineCopy(page: Page) {
  await expect(page.locator('html[data-offline="saved"]')).toBeAttached({ timeout: 15_000 });
}

// What keeps Chrome from offering to install the page, e.g. "manifest-missing-suitable-icon".
async function installabilityErrors(page: Page) {
  const session = await page.context().newCDPSession(page);
  const { installabilityErrors } = await session.send("Page.getInstallabilityErrors");
  await session.detach();
  return installabilityErrors.map(({ errorId }) => errorId);
}

// The manifest the page links to, as browsers get it.
async function linkedManifest(page: Page) {
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  expect(href).toBeTruthy();
  const response = await page.request.get(href!);
  expect(response.ok()).toBe(true);
  return { href, manifest: (await response.json()) as MetadataRoute.Manifest };
}

// Chrome wants a square icon of at least 144px for any use. Android draws the home screen icon from
// the 192px one and the splash screen from the 512px one; launchers that cut icons into circles take
// the maskable one.
async function expectIcons(page: Page, icons: MetadataRoute.Manifest["icons"] = []) {
  const sizes = (purpose: string) =>
    icons.filter((icon) => (icon.purpose ?? "any").split(" ").includes(purpose)).map((icon) => icon.sizes);
  expect(sizes("any")).toEqual(expect.arrayContaining(["192x192", "512x512"]));
  expect(sizes("maskable")).toContain("512x512");
  for (const icon of icons) {
    const response = await page.request.get(icon.src);
    expect(response.headers()["content-type"], icon.src).toBe("image/png");
  }
}

test("the site can be installed", async ({ page }) => {
  await page.goto("/en");
  await waitForOfflineCopy(page);

  expect(await installabilityErrors(page)).toEqual([]);

  const { manifest } = await linkedManifest(page);
  expect(manifest).toMatchObject({ id: "/", start_url: "/", scope: "/", display: "standalone" });
  await expectIcons(page, manifest.icons);
});

test.describe("invitation", () => {
  test.beforeEach(async ({ request }) => {
    const response = await request.get(INVITATION);
    test.skip(
      response.status() === 404,
      `no invitation at ${INVITATION}: seed e2e/seed.sql or set E2E_INVITATION_SLUG`,
    );
  });

  test("can be installed as an app of its own", async ({ page }) => {
    await page.goto(INVITATION);
    await waitForOfflineCopy(page);

    expect(await installabilityErrors(page)).toEqual([]);

    // Its own manifest, not the site's: the app opens this invitation and stays within it.
    const { href, manifest } = await linkedManifest(page);
    expect(href).toBe(`${INVITATION}/manifest`);
    expect(manifest).toMatchObject({ id: INVITATION, start_url: INVITATION, scope: INVITATION, display: "standalone" });
    await expectIcons(page, manifest.icons);
  });
});
