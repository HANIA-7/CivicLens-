import { describe, expect, it } from "vitest";
import { canTransition, allowedNextStatuses } from "./status";
import { duplicateScore, buildMatchReason } from "./duplicate";
import { editWindowOpen } from "./rules";
import { assertOwnerOrAdmin } from "./helpers";

describe("status transitions", () => {
  it("allows submitted to under_review", () => {
    expect(canTransition("submitted", "under_review")).toBe(true);
  });

  it("allows an admin-confirmed resolution straight from submitted", () => {
    expect(canTransition("submitted", "resolved")).toBe(true);
  });

  it("blocks a rejected report from being resolved directly", () => {
    expect(canTransition("rejected", "resolved")).toBe(false);
  });

  it("allows resolved back to in_progress", () => {
    expect(canTransition("resolved", "in_progress")).toBe(true);
  });

  it("blocks a report from moving to the same status", () => {
    expect(canTransition("in_progress", "in_progress")).toBe(false);
  });

  it("blocks rejected straight to resolved", () => {
    expect(canTransition("rejected", "resolved")).toBe(false);
  });

  it("lists allowed next statuses", () => {
    expect(allowedNextStatuses("under_review").sort()).toEqual(["in_progress", "rejected", "resolved"]);
  });
});

describe("duplicate scoring", () => {
  it("scores an identical nearby report highly", () => {
    const score = duplicateScore({ distanceM: 5, textSimilarity: 1, ageDays: 0 });
    expect(score).toBeGreaterThan(0.9);
  });

  it("scores a distant old report below the 0.4 threshold", () => {
    const score = duplicateScore({ distanceM: 149, textSimilarity: 0.1, ageDays: 55 });
    expect(score).toBeLessThan(0.4);
  });

  it("keeps the score inside 0 and 1", () => {
    const score = duplicateScore({ distanceM: 9999, textSimilarity: 5, ageDays: 999 });
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(1);
  });

  it("builds a readable reason", () => {
    const reason = buildMatchReason({ distanceM: 42, textSimilarity: 0.9, ageDays: 2 });
    expect(reason).toContain("42 m away");
    expect(reason).toContain("very similar description");
  });
});

describe("edit rules and ownership", () => {
  it("allows edits only while submitted", () => {
    expect(editWindowOpen("submitted")).toBe(true);
    expect(editWindowOpen("under_review")).toBe(false);
  });

  it("lets an admin view any report", () => {
    expect(() => assertOwnerOrAdmin({ id: "a", role: "admin" }, "b")).not.toThrow();
  });

  it("blocks a citizen from another user's report", () => {
    expect(() => assertOwnerOrAdmin({ id: "a", role: "citizen" }, "b")).toThrow(/own/i);
  });

  it("lets a citizen view their own report", () => {
    expect(() => assertOwnerOrAdmin({ id: "a", role: "citizen" }, "a")).not.toThrow();
  });
});
