import { describe, expect, it } from "vitest";
import { dateFromDay, yerevanDay } from "./vendor-status";

describe("vendor mark days", () => {
  it("reads a moment as its day in Yerevan", () => {
    // 21:30 UTC is already the next day in Yerevan (UTC+4).
    expect(yerevanDay(new Date("2026-12-10T21:30:00Z"))).toBe("2026-12-11");
    expect(yerevanDay(null)).toBe("");
  });

  it("keeps the stored moment when the day is unchanged", () => {
    const current = new Date("2026-12-10T09:15:00Z");
    expect(dateFromDay("2026-12-10", current)).toBe(current);
  });

  it("stores a new day as its midnight in Yerevan, and an empty one as no mark", () => {
    expect(dateFromDay("2026-12-05", new Date("2026-12-10T09:15:00Z"))?.toISOString()).toBe("2026-12-04T20:00:00.000Z");
    expect(dateFromDay("", new Date())).toBeNull();
  });
});
