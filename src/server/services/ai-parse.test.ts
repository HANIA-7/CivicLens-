import { describe, expect, it } from "vitest";
import { parseAnalysisResponse, isRetryableAiError } from "./ai-parse";

const valid = {
  predicted_category: "roads_potholes",
  summary: "A wide pothole is visible in the road surface near a junction.",
  evidence_description: "A broken road surface with loose gravel around the edges.",
  inferred_notes: {
    possible_causes: ["water damage"],
    affected_area: "one lane",
    safety_concern: "vehicles may swerve",
    time_sensitivity: "soon",
  },
  suggested_severity: "high",
  severity_reason: "The hole is large enough to affect a full wheel track.",
  confidence_score: 0.82,
  verify_notes: { check_on_site: ["Measure the depth"], suggested_department: "roads" },
};

describe("parseAnalysisResponse", () => {
  it("parses valid JSON", () => {
    const result = parseAnalysisResponse(JSON.stringify(valid));
    expect(result.predicted_category).toBe("roads_potholes");
    expect(result.confidence_score).toBe(0.82);
  });

  it("extracts JSON wrapped in prose or code fences", () => {
    const wrapped = "Here you go:\n```json\n" + JSON.stringify(valid) + "\n```";
    expect(parseAnalysisResponse(wrapped).suggested_severity).toBe("high");
  });

  it("throws on unreadable output instead of inventing a result", () => {
    expect(() => parseAnalysisResponse("not json at all")).toThrow(/unreadable/i);
  });

  it("throws when required fields are missing", () => {
    const incomplete = { ...valid, summary: undefined };
    expect(() => parseAnalysisResponse(JSON.stringify(incomplete))).toThrow(/incomplete/i);
  });

  it("rejects an unknown severity", () => {
    const bad = { ...valid, suggested_severity: "catastrophic" };
    expect(() => parseAnalysisResponse(JSON.stringify(bad))).toThrow();
  });

  it("rejects a confidence outside 0 to 1", () => {
    const bad = { ...valid, confidence_score: 7 };
    expect(() => parseAnalysisResponse(JSON.stringify(bad))).toThrow();
  });
});

describe("isRetryableAiError", () => {
  it("retries rate limits and 5xx", () => {
    expect(isRetryableAiError(new Error("429 Too Many Requests"))).toBe(true);
    expect(isRetryableAiError(new Error("503 unavailable"))).toBe(true);
  });

  it("does not retry validation errors", () => {
    expect(isRetryableAiError(new Error("AI returned an incomplete response"))).toBe(false);
  });
});
