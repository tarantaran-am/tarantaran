import { describe, expect, it } from "vitest";
import { authCallbackUrl } from "./routes";

describe("authCallbackUrl", () => {
  it("carries the locale", () => {
    expect(authCallbackUrl("https://tarantaran.am", "hy")).toBe("https://tarantaran.am/api/auth/callback?locale=hy");
  });

  it("carries the vendor's personal link when there is one", () => {
    expect(authCallbackUrl("https://tarantaran.am", "ru", "0123456789abcdef0123456789abcdef")).toBe(
      "https://tarantaran.am/api/auth/callback?locale=ru&claim=0123456789abcdef0123456789abcdef",
    );
    expect(authCallbackUrl("https://tarantaran.am", "ru", null)).toBe(
      "https://tarantaran.am/api/auth/callback?locale=ru",
    );
  });
});
