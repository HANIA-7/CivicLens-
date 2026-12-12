import { describe, expect, it } from "vitest";
import { reportLink } from "./map-links";
import { priorityReasons } from "./priority";
import type { PriorityBreakdown } from "@/types";

describe("map popup link rules", () => {
  it("sends an admin to the admin view", () => {
    expect(reportLink({ id: "x", isAdmin: true })).toBe("/admin/complaints/x");
  });

  it("sends the owner to the citizen view", () => {
    expect(reportLink({ id: "x", isOwner: true })).toBe("/complaints/x");
  });

  it("gives every signed-in citizen a link, including other people's reports", () => {
    expect(reportLink({ id: "x", isOwner: false, isAdmin: false })).toBe("/complaints/x");
  });

  it("prefers the admin view when a person is both", () => {
    expect(reportLink({ id: "x", isOwner: true, isAdmin: true })).toBe(
      "/admin/complaints/x",
    );
  });
});

describe("priority reason chips", () => {
  const breakdown: PriorityBreakdown = {
    severity: 40,
    nearbySimilar: 15,
    supporters: 6,
    recency: 8,
    categoryRisk: 10,
    total: 79,
    severityValue: "high",
    nearbySimilarReports: 3,
    supportersCount: 2,
    ageDays: 1,
    category: "roads_potholes",
    capped: false,
  };

  it("explains each meaningful part", () => {
    const labels = priorityReasons(breakdown).map((reason) => reason.label);
    expect(labels).toContain("High severity +40");
    expect(labels).toContain("3 open reports nearby +15");
    expect(labels).toContain("2 people say me too +6");
    expect(labels).toContain("Recent +8");
    expect(labels).toContain("Category risk +10");
  });

  it("orders the biggest contribution first", () => {
    const reasons = priorityReasons(breakdown);
    expect(reasons[0]?.points).toBe(40);
    expect(reasons.map((reason) => reason.points)).toEqual(
      [...reasons.map((reason) => reason.points)].sort((a, b) => b - a),
    );
  });

  it("hides zero parts and copes with a missing breakdown", () => {
    const labels = priorityReasons({
      ...breakdown,
      supporters: 0,
      supportersCount: 0,
      nearbySimilar: 0,
      nearbySimilarReports: 0,
    }).map((reason) => reason.label);
    expect(labels).not.toContain("2 people say me too +6");
    expect(priorityReasons(null)).toEqual([]);
  });
});
