import { describe, expect, it } from "vitest";
import { pageNumbers } from "./page-numbers";

describe("pageNumbers", () => {
  it("shows every page while they are few", () => {
    expect(pageNumbers(1, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(pageNumbers(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("skips the far pages of a long listing", () => {
    expect(pageNumbers(1, 19)).toEqual([1, 2, 3, 4, 5, "gap", 19]);
    expect(pageNumbers(10, 19)).toEqual([1, "gap", 9, 10, 11, "gap", 19]);
    expect(pageNumbers(19, 19)).toEqual([1, "gap", 15, 16, 17, 18, 19]);
  });

  it("never hides a single page behind a gap, and always has the neighbours of the current one", () => {
    for (let total = 1; total <= 30; total++) {
      for (let page = 1; page <= total; page++) {
        const shown = pageNumbers(page, total);
        expect(shown).toEqual(expect.arrayContaining([page, Math.max(1, page - 1), Math.min(total, page + 1)]));
        const missing = shown.map((item, index) =>
          item === "gap" ? (shown[index + 1] as number) - (shown[index - 1] as number) - 1 : 2,
        );
        expect(Math.min(...missing)).toBeGreaterThan(1);
      }
    }
  });
});
