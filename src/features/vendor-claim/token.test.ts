import { describe, expect, it } from "vitest";
import { claimMessage, claimUrl, isClaimToken } from "./token";

describe("isClaimToken", () => {
  it("accepts 32 lowercase hex characters", () => {
    expect(isClaimToken("0123456789abcdef0123456789abcdef")).toBe(true);
  });

  it("rejects anything else", () => {
    expect(isClaimToken(undefined)).toBe(false);
    expect(isClaimToken("")).toBe(false);
    expect(isClaimToken("0123456789abcdef0123456789abcde")).toBe(false);
    expect(isClaimToken("0123456789ABCDEF0123456789ABCDEF")).toBe(false);
    expect(isClaimToken("0123456789abcdef0123456789abcdeg")).toBe(false);
    expect(isClaimToken("../account/0123456789abcdef01234")).toBe(false);
  });
});

describe("claimUrl", () => {
  it("builds the Armenian claim page link", () => {
    expect(claimUrl("https://tarantaran.am", "abc")).toBe("https://tarantaran.am/hy/claim/abc");
    expect(claimUrl("https://tarantaran.am/", "abc")).toBe("https://tarantaran.am/hy/claim/abc");
  });

  it("keeps the page's language when given one", () => {
    expect(claimUrl("https://tarantaran.am", "abc", "ru")).toBe("https://tarantaran.am/ru/claim/abc");
  });
});

describe("claimMessage", () => {
  it("puts the link on its own line after the Armenian text and the browser hint", () => {
    expect(claimMessage("https://x.am/hy/claim/abc")).toBe(
      "Կարող եք ինքներդ խմբագրել Ձեր էջն այս հղումով\n(բացեք Safari-ով կամ Chrome-ով, ոչ Instagram-ում)\nhttps://x.am/hy/claim/abc",
    );
  });
});
