import { describe, expect, it } from "vitest";
import {
  normalisePrefill,
  prefillResponseSchema,
  resolutionDecisionSchema,
  resolutionResponseSchema,
} from "./ai";

const validPrefill = {
  title: "Pothole near the school gate",
  description: "A deep pothole fills with water when it rains.",
  category: "roads_potholes",
  confidence: 0.82,
  is_civic_issue: true,
};

describe("prefill response schema", () => {
  it("accepts a complete answer", () => {
    expect(prefillResponseSchema.safeParse(validPrefill).success).toBe(true);
  });

  it("rejects a missing field", () => {
    const { description: _description, ...partial } = validPrefill;
    void _description;
    expect(prefillResponseSchema.safeParse(partial).success).toBe(false);
  });

  it("rejects an unknown category", () => {
    expect(
      prefillResponseSchema.safeParse({ ...validPrefill, category: "aliens" }).success,
    ).toBe(false);
  });

  it("rejects a confidence above one", () => {
    expect(
      prefillResponseSchema.safeParse({ ...validPrefill, confidence: 1.4 }).success,
    ).toBe(false);
  });

  it("rejects a title above 120 characters", () => {
    expect(
      prefillResponseSchema.safeParse({ ...validPrefill, title: "a".repeat(121) }).success,
    ).toBe(false);
  });

  it("clamps long model text before validation", () => {
    const clamped = normalisePrefill({ ...validPrefill, title: "a".repeat(300) });
    const parsed = prefillResponseSchema.safeParse(clamped);
    expect(parsed.success).toBe(true);
    expect(parsed.success && parsed.data.title.length).toBe(120);
  });

  it("rejects a non-civic answer that is missing the flag", () => {
    const { is_civic_issue: _flag, ...partial } = validPrefill;
    void _flag;
    expect(prefillResponseSchema.safeParse(partial).success).toBe(false);
  });
});

const validResolution = {
  same_location: "same",
  assessment: "likely_resolved",
  reason: "The pothole is filled and the road surface is level.",
  confidence: 0.7,
};

describe("resolution check schema", () => {
  it("accepts a cautious answer", () => {
    expect(resolutionResponseSchema.safeParse(validResolution).success).toBe(true);
  });

  it("accepts inconclusive and unclear", () => {
    expect(
      resolutionResponseSchema.safeParse({
        ...validResolution,
        same_location: "unclear",
        assessment: "inconclusive",
      }).success,
    ).toBe(true);
  });

  it("rejects an assessment outside the enum", () => {
    expect(
      resolutionResponseSchema.safeParse({ ...validResolution, assessment: "perfect" }).success,
    ).toBe(false);
  });

  it("rejects a missing reason", () => {
    const { reason: _reason, ...partial } = validResolution;
    void _reason;
    expect(resolutionResponseSchema.safeParse(partial).success).toBe(false);
  });
});

describe("resolution decision", () => {
  it("accepts a confirmed resolution", () => {
    expect(
      resolutionDecisionSchema.safeParse({
        checkId: "0b3b1f8e-3a1c-4f0a-9d63-6f4f0f2f3c11",
        decision: "confirmed_resolved",
      }).success,
    ).toBe(true);
  });

  it("rejects an unknown decision", () => {
    expect(
      resolutionDecisionSchema.safeParse({
        checkId: "0b3b1f8e-3a1c-4f0a-9d63-6f4f0f2f3c11",
        decision: "maybe",
      }).success,
    ).toBe(false);
  });

  it("rejects a non-uuid check id", () => {
    expect(
      resolutionDecisionSchema.safeParse({ checkId: "abc", decision: "not_resolved" }).success,
    ).toBe(false);
  });

  it("rejects a note that is too long", () => {
    expect(
      resolutionDecisionSchema.safeParse({
        checkId: "0b3b1f8e-3a1c-4f0a-9d63-6f4f0f2f3c11",
        decision: "not_resolved",
        note: "a".repeat(501),
      }).success,
    ).toBe(false);
  });
});
