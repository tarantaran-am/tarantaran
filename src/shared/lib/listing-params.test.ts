import { describe, expect, it } from "vitest";
import { listingAddress } from "./listing-params";

const address = (page: string | undefined, filtered = false) =>
  listingAddress("/catalog/venues", { page, filtered }).path;

describe("listingAddress", () => {
  it("gives every page after the first an address of its own", () => {
    expect(address("3")).toBe("/catalog/venues?page=3");
  });

  it("has one address for the first page, however it is asked for", () => {
    for (const page of [undefined, "1", "0", "-2", "abc"]) expect(address(page)).toBe("/catalog/venues");
  });

  it("points a filtered listing to the whole one", () => {
    expect(address("3", true)).toBe("/catalog/venues");
  });
});
