import { describe, expect, it } from "vitest";
import { vendorTagsToRefresh, type VendorPagesState } from "./vendor-pages";

const shown: VendorPagesState = {
  slug: "anna-photo",
  category: "photographers",
  extraCategories: [],
  isPublished: true,
  outreachStatus: "not_contacted",
};

const anna = "vendor:photographers/anna-photo";
const everything = [anna, "vendor-counts", "vendor-total", "vendor-paths"].sort();

describe("vendorTagsToRefresh", () => {
  it("refreshes only the vendor's data for an edit that keeps it shown in the same place", () => {
    expect(vendorTagsToRefresh(shown, { ...shown, outreachStatus: "agreed" }, false)).toEqual([anna]);
  });

  it("refreshes the counts, the total and the addresses when a shown vendor is added", () => {
    expect(vendorTagsToRefresh(null, shown, false).sort()).toEqual(everything);
  });

  it("refreshes the counts, the total and the addresses when a vendor is deleted, declined or unpublished", () => {
    expect(vendorTagsToRefresh(shown, null, false).sort()).toEqual(everything);
    expect(vendorTagsToRefresh(shown, { ...shown, outreachStatus: "declined" }, false).sort()).toEqual(everything);
    expect(vendorTagsToRefresh(shown, { ...shown, isPublished: false }, false).sort()).toEqual(everything);
  });

  it("leaves the counts, the total and the addresses alone for a hidden vendor", () => {
    expect(vendorTagsToRefresh(null, { ...shown, isPublished: false }, false)).toEqual([anna]);
  });

  it("refreshes the counts only when the categories of a shown vendor change", () => {
    expect(vendorTagsToRefresh(shown, { ...shown, extraCategories: ["videographers"] }, false).sort()).toEqual(
      [anna, "vendor-counts"].sort(),
    );
  });

  it("refreshes both addresses and the address list when the slug changes", () => {
    expect(vendorTagsToRefresh(shown, { ...shown, slug: "anna" }, false).sort()).toEqual(
      [anna, "vendor:photographers/anna", "vendor-paths"].sort(),
    );
  });

  it("treats agreeing as appearing on the site while unconfirmed vendors are hidden", () => {
    expect(vendorTagsToRefresh(shown, { ...shown, outreachStatus: "agreed" }, true).sort()).toEqual(everything);
    expect(vendorTagsToRefresh(shown, { ...shown, outreachStatus: "awaiting_reply" }, true)).toEqual([anna]);
  });
});
