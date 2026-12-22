import { expect, test } from "@playwright/test";

test("home page renders", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("unknown route renders the not-found page", async ({ page }) => {
  const response = await page.goto("/this-route-does-not-exist");

  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
});

test("a listing has no pages past its last one", async ({ request }) => {
  expect((await request.get("/en/catalog/venues")).status()).toBe(200);
  expect((await request.get("/en/catalog/venues?page=999")).status()).toBe(404);
  expect((await request.get("/en/catalog?page=999")).status()).toBe(404);
});
