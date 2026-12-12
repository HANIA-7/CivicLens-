import { describe, expect, it } from "vitest";
import { isUrgentPin, parseHomeCounters, roundCoordinate, toHomePin } from "./home";

describe("public home counters", () => {
  it("maps the SQL keys to typed numbers", () => {
    expect(
      parseHomeCounters({
        total: 20,
        resolved: 7,
        in_progress: 3,
        this_week: "5",
        open: 12,
      }),
    ).toEqual({ total: 20, resolved: 7, inProgress: 3, thisWeek: 5, open: 12 });
  });

  it("returns zeroes for junk", () => {
    expect(parseHomeCounters("nope")).toEqual({
      total: 0,
      resolved: 0,
      inProgress: 0,
      thisWeek: 0,
      open: 0,
    });
  });
});

describe("public pin whitelist", () => {
  it("keeps only the public fields", () => {
    const pin = toHomePin({
      id: "secret-id",
      title: "My house is here",
      user_id: "user-1",
      address_text: "12 Main Street",
      image_path: "user-1/photo.jpg",
      description: "private text",
      category: "roads_potholes",
      status: "submitted",
      severity: "high",
      priority_score: 72,
      latitude: 12.971599,
      longitude: 77.594566,
    });

    expect(Object.keys(pin).sort()).toEqual([
      "category",
      "latitude",
      "longitude",
      "status",
      "urgent",
    ]);
    expect(JSON.stringify(pin)).not.toContain("secret-id");
    expect(JSON.stringify(pin)).not.toContain("Main Street");
    expect(JSON.stringify(pin)).not.toContain("user-1");
  });

  it("rounds coordinates so an exact home is not shown", () => {
    expect(roundCoordinate(12.971599)).toBe(12.972);
    expect(roundCoordinate(77.594566)).toBe(77.595);
  });

  it("marks urgent open reports but never a fixed one", () => {
    expect(isUrgentPin({ status: "submitted", priority_score: 60, severity: null })).toBe(true);
    expect(isUrgentPin({ status: "submitted", priority_score: 10, severity: "critical" })).toBe(true);
    expect(isUrgentPin({ status: "resolved", priority_score: 90, severity: "critical" })).toBe(false);
    expect(isUrgentPin({ status: "in_progress", priority_score: 10, severity: "low" })).toBe(false);
  });
});
