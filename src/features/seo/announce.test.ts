import { beforeEach, describe, expect, it, vi } from "vitest";
import { announcePages } from "./announce";
import { submitToIndexNow } from "./indexnow";

const deployment = vi.hoisted(() => ({ isProductionDeployment: true }));

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: (task: () => unknown) => task() }));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));
vi.mock("@/shared/config/deployment", () => deployment);
vi.mock("@/shared/config/seo", () => ({ SITE_URL: "https://www.example.am" }));
vi.mock("@/i18n/navigation", () => ({
  getPathname: ({ href, locale }: { href: string; locale: string }) => `/${locale}${href}`,
}));
vi.mock("./indexnow", async (original) => ({
  ...(await original<typeof import("./indexnow")>()),
  submitToIndexNow: vi.fn().mockResolvedValue(undefined),
}));

beforeEach(() => {
  vi.mocked(submitToIndexNow).mockClear();
  deployment.isProductionDeployment = true;
});

describe("announcePages", () => {
  it("reports the Russian and English addresses of a page", () => {
    announcePages(["/catalog/venues/a"]);
    expect(submitToIndexNow).toHaveBeenCalledWith([
      "https://www.example.am/ru/catalog/venues/a",
      "https://www.example.am/en/catalog/venues/a",
    ]);
  });

  it("reports nothing without pages or outside the production site", () => {
    announcePages([]);
    deployment.isProductionDeployment = false;
    announcePages(["/catalog/venues/a"]);
    expect(submitToIndexNow).not.toHaveBeenCalled();
  });
});
