import { describe, expect, it } from "vitest";
import { vendorPathsToAnnounce, vendorTagsToRefresh, type VendorPagesState } from "./vendor-pages";

const shown: VendorPagesState = {
  slug: "anna-photo",
  category: "photographers",
  extraCategories: [],
  isPublished: true,
  outreachStatus: "not_contacted",
  contentUpdatedAt: null,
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

  it("refreshes the address list, which the sitemap dates come from, when a shown vendor's content changes", () => {
    const contentUpdatedAt = new Date("2026-12-23T10:00:00Z");
    expect(vendorTagsToRefresh(shown, { ...shown, contentUpdatedAt }, false).sort()).toEqual(
      [anna, "vendor-paths"].sort(),
    );
    const hidden = { ...shown, isPublished: false };
    expect(vendorTagsToRefresh(hidden, { ...hidden, contentUpdatedAt }, false)).toEqual([anna]);
  });

  it("treats agreeing as appearing on the site while unconfirmed vendors are hidden", () => {
    expect(vendorTagsToRefresh(shown, { ...shown, outreachStatus: "agreed" }, true).sort()).toEqual(everything);
    expect(vendorTagsToRefresh(shown, { ...shown, outreachStatus: "awaiting_reply" }, true)).toEqual([anna]);
  });
});

describe("vendorPathsToAnnounce", () => {
  const page = "/catalog/photographers/anna-photo";

  it("reports the page when a shown vendor is added, edited or taken down", () => {
    expect(vendorPathsToAnnounce(null, shown, false)).toEqual([page]);
    expect(vendorPathsToAnnounce(shown, shown, false)).toEqual([page]);
    expect(vendorPathsToAnnounce(shown, null, false)).toEqual([page]);
    expect(vendorPathsToAnnounce(shown, { ...shown, outreachStatus: "declined" }, false)).toEqual([page]);
  });

  it("reports both addresses when the slug changes", () => {
    expect(vendorPathsToAnnounce(shown, { ...shown, slug: "anna" }, false)).toEqual([
      page,
      "/catalog/photographers/anna",
    ]);
  });

  it("reports nothing for a vendor who is not on the site", () => {
    const hidden = { ...shown, isPublished: false };
    expect(vendorPathsToAnnounce(null, hidden, false)).toEqual([]);
    expect(vendorPathsToAnnounce(hidden, hidden, false)).toEqual([]);
    expect(vendorPathsToAnnounce(shown, shown, true)).toEqual([]);
  });

  it("reports a status change only when it shows on the page", () => {
    expect(vendorPathsToAnnounce(shown, { ...shown, outreachStatus: "awaiting_reply" }, false)).toEqual([]);
    expect(vendorPathsToAnnounce(shown, { ...shown, outreachStatus: "agreed" }, false)).toEqual([page]);
  });
});
