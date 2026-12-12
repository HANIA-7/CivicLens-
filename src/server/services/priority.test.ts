import { describe, expect, it } from "vitest";
import { computePriority, isHighPriority } from "./priority";

const now = new Date("2026-01-10T12:00:00.000Z");

describe("computePriority", () => {
  it("returns zero severity points when severity is missing", () => {
    const result = computePriority({
      severity: null,
      createdAt: now,
      category: "other",
      now,
    });
    expect(result.severity).toBe(0);
  });

  it("scores a critical new report in a high-risk category as high priority", () => {
    const result = computePriority({
      severity: "critical",
      createdAt: new Date(now.getTime() - 60 * 60 * 1000),
      category: "roads_potholes",
      nearbySimilarReports: 2,
      now,
    });
    // 50 + 10 + ~10 + 10 = 80
    expect(result.severity).toBe(50);
    expect(result.nearbySimilar).toBe(10);
    expect(result.categoryRisk).toBe(10);
    expect(result.total).toBeGreaterThanOrEqual(75);
    expect(isHighPriority(result.total)).toBe(true);
  });

  it("adds three points per supporter and caps them at 15", () => {
    const four = computePriority({
      severity: "low",
      createdAt: now,
      category: "garbage_sanitation",
      supporters: 4,
      now,
    });
    expect(four.supporters).toBe(12);
    expect(four.supportersCount).toBe(4);

    const many = computePriority({
      severity: "low",
      createdAt: now,
      category: "garbage_sanitation",
      supporters: 20,
      now,
    });
    expect(many.supporters).toBe(15);
  });

  it("keeps the total at or below 100 with nearby and supporter points", () => {
    const result = computePriority({
      severity: "critical",
      createdAt: now,
      category: "roads_potholes",
      nearbySimilarReports: 10,
      supporters: 10,
      now,
    });
    expect(result.total).toBeLessThanOrEqual(100);
    expect(result.capped).toBe(true);
  });

  it("caps nearby points at 20", () => {
    const result = computePriority({
      severity: "low",
      createdAt: now,
      category: "garbage_sanitation",
      nearbySimilarReports: 12,
      now,
    });
    expect(result.nearbySimilar).toBe(20);
  });

  it("fades recency to zero after seven days", () => {
    const result = computePriority({
      severity: "medium",
      createdAt: new Date(now.getTime() - 8 * 86_400_000),
      category: "streetlights",
      now,
    });
    expect(result.recency).toBe(0);
    expect(result.total).toBe(25 + 0 + 0 + 7);
  });

  it("never exceeds 100", () => {
    const result = computePriority({
      severity: "critical",
      createdAt: now,
      category: "waterlogging_drainage",
      nearbySimilarReports: 20,
      now,
    });
    expect(result.total).toBeLessThanOrEqual(100);
  });

  it("is below the high priority threshold for a low severity old report", () => {
    const result = computePriority({
      severity: "low",
      createdAt: new Date(now.getTime() - 30 * 86_400_000),
      category: "other",
      now,
    });
    expect(result.total).toBe(13);
    expect(isHighPriority(result.total)).toBe(false);
  });
});
