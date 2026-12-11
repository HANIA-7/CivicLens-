import { describe, expect, it } from "vitest";
import { complaintInputSchema, complaintUpdateSchema, statusChangeSchema } from "./complaint";
import { complaintFilterSchema, paginationSchema, bboxSchema } from "./common";
import { registerSchema, loginSchema } from "./auth";

const validComplaint = {
  title: "Pothole near the school",
  description: "A deep pothole that fills with water when it rains.",
  category: "roads_potholes",
  latitude: 12.97,
  longitude: 77.59,
};

describe("complaint input", () => {
  it("accepts a valid report", () => {
    expect(complaintInputSchema.safeParse(validComplaint).success).toBe(true);
  });

  it("rejects a short title", () => {
    const result = complaintInputSchema.safeParse({ ...validComplaint, title: "ab" });
    expect(result.success).toBe(false);
  });

  it("rejects an out-of-range latitude", () => {
    const result = complaintInputSchema.safeParse({ ...validComplaint, latitude: 120 });
    expect(result.success).toBe(false);
  });

  it("defaults the category to other", () => {
    const result = complaintInputSchema.parse({ ...validComplaint, category: undefined });
    expect(result.category).toBe("other");
  });

  it("rejects an unknown category", () => {
    expect(
      complaintInputSchema.safeParse({ ...validComplaint, category: "aliens" }).success,
    ).toBe(false);
  });

  it("does not allow status in an owner update", () => {
    const result = complaintUpdateSchema.safeParse({ status: "resolved" });
    expect(result.success).toBe(false);
  });

  it("does not allow priority in a status change", () => {
    const result = statusChangeSchema.safeParse({ status: "resolved", priority_score: 99 });
    expect(result.success).toBe(true);
    // unknown keys are stripped, never applied
    expect(result.success && "priority_score" in result.data).toBe(false);
  });
});

describe("filters and pagination", () => {
  it("rejects a page size above 50", () => {
    expect(paginationSchema.safeParse({ pageSize: "100" }).success).toBe(false);
  });

  it("coerces page values", () => {
    const parsed = paginationSchema.parse({ page: "3", pageSize: "20" });
    expect(parsed.page).toBe(3);
    expect(parsed.pageSize).toBe(20);
  });

  it("parses a valid bbox", () => {
    const parsed = bboxSchema.parse("77.4,12.8,77.7,13.1");
    expect(parsed).toEqual([77.4, 12.8, 77.7, 13.1]);
  });

  it("rejects an inverted bbox", () => {
    expect(bboxSchema.safeParse("77.7,13.1,77.4,12.8").success).toBe(false);
  });

  it("defaults sort to newest", () => {
    const parsed = complaintFilterSchema.parse({});
    expect(parsed.sort).toBe("newest");
  });
});

describe("auth validators", () => {
  it("rejects a password shorter than 8 characters", () => {
    const result = registerSchema.safeParse({
      full_name: "Asha Rao",
      email: "asha@example.com",
      password: "short",
      confirm_password: "short",
    });
    expect(result.success).toBe(false);
  });

  it("rejects mismatched passwords", () => {
    const result = registerSchema.safeParse({
      full_name: "Asha Rao",
      email: "asha@example.com",
      password: "longenough1",
      confirm_password: "longenough2",
    });
    expect(result.success).toBe(false);
  });

  it("lowercases the login email", () => {
    const parsed = loginSchema.parse({ email: "ASHA@Example.com", password: "x" });
    expect(parsed.email).toBe("asha@example.com");
  });
});
