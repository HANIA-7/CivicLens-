import { describe, expect, it } from "vitest";
import { parseComplaintStats, emptyStatusCounts } from "./analytics";

describe("parseComplaintStats", () => {
  it("returns zeroes for an empty answer", () => {
    const parsed = parseComplaintStats(null);
    expect(parsed.total).toBe(0);
    expect(parsed.byStatus).toEqual(emptyStatusCounts());
    expect(parsed.trend).toEqual([]);
    expect(parsed.byCategory).toEqual([]);
  });

  it("reads the counts produced by the SQL function", () => {
    const parsed = parseComplaintStats({
      total: 12,
      byStatus: { submitted: 5, under_review: 2, in_progress: 3, resolved: 2, rejected: 0 },
      byCategory: { roads_potholes: 7, garbage_sanitation: 5 },
      bySeverity: { high: 4, low: 1 },
      trend: [{ date: "2026-12-01", count: 2 }],
      lastNDays: "8",
      resolvedLastNDays: 2,
      highPriority: 4,
      avgPriority: 51.5,
    });

    expect(parsed.total).toBe(12);
    expect(parsed.byStatus.in_progress).toBe(3);
    expect(parsed.open).toBe(10);
    expect(parsed.byCategory).toEqual([
      { category: "roads_potholes", count: 7 },
      { category: "garbage_sanitation", count: 5 },
    ]);
    expect(parsed.bySeverity).toEqual([
      { severity: "low", count: 1 },
      { severity: "high", count: 4 },
    ]);
    expect(parsed.trend).toEqual([{ date: "2026-12-01", count: 2 }]);
    expect(parsed.lastNDays).toBe(8);
    expect(parsed.avgPriority).toBe(51.5);
  });

  it("ignores an unknown category or severity and never crashes", () => {
    const parsed = parseComplaintStats({
      byCategory: { aliens: 4, roads_potholes: 1 },
      bySeverity: { extreme: 2 },
    });
    expect(parsed.byCategory).toEqual([{ category: "roads_potholes", count: 1 }]);
    expect(parsed.bySeverity).toEqual([]);
  });
});
