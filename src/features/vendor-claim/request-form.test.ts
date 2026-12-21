import { describe, expect, it } from "vitest";
import { checkClaimRequest } from "./request-form";

describe("checkClaimRequest", () => {
  it("accepts a name and a contact, trimmed", () => {
    expect(checkClaimRequest({ name: " Aram ", contact: " @aram_photo " })).toEqual({
      request: { name: "Aram", contact: "@aram_photo" },
    });
  });

  it("reports every missing field", () => {
    expect(checkClaimRequest({ name: " ", contact: "ab" })).toEqual({ invalid: ["name", "contact"] });
  });

  it("rejects a contact that is too long", () => {
    expect(checkClaimRequest({ name: "Aram", contact: "x".repeat(201) })).toEqual({ invalid: ["contact"] });
  });
});
