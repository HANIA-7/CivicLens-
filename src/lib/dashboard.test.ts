import { describe, expect, it } from "vitest";
import { deltaPercent, parsePeriodDays, sparklinePoints } from "./dashboard";

describe("dashboard deltas", () => {
  it("hides the change when the previous period is empty", () => {
    expect(deltaPercent(5, 0)).toBeNull();
    expect(deltaPercent(0, 0)).toBeNull();
    expect(deltaPercent(5, null)).toBeNull();
    expect(deltaPercent(5, undefined)).toBeNull();
  });

  it("computes an increase and a decrease", () => {
    expect(deltaPercent(10, 5)).toBe(100);
    expect(deltaPercent(5, 10)).toBe(-50);
    expect(deltaPercent(3, 4)).toBe(-25);
  });

  it("returns null for unusable numbers", () => {
    expect(deltaPercent(Number.NaN, 5)).toBeNull();
    expect(deltaPercent(5, Number.POSITIVE_INFINITY)).toBeNull();
  });
});

describe("sparkline points", () => {
  it("is empty without data", () => {
    expect(sparklinePoints([])).toBe("");
  });

  it("spreads the points across the full width", () => {
    const points = sparklinePoints([0, 10, 5], 100, 20);
    expect(points.split(" ")).toHaveLength(3);
    expect(points.startsWith("0,")).toBe(true);
    expect(points).toContain("100,");
  });

  it("puts the largest value at the top", () => {
    const points = sparklinePoints([0, 10], 100, 20).split(" ");
    expect(points[0]?.split(",")[1]).toBe("20");
    expect(points[1]?.split(",")[1]).toBe("0");
  });
});

describe("period parsing", () => {
  it("accepts only the offered periods", () => {
    expect(parsePeriodDays("7")).toBe(7);
    expect(parsePeriodDays("90")).toBe(90);
    expect(parsePeriodDays("12")).toBe(30);
    expect(parsePeriodDays(undefined)).toBe(30);
  });
});
