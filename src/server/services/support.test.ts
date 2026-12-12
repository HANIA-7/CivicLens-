import { describe, expect, it } from "vitest";
import { supportBlockedReason } from "./support";

describe("Me too rules", () => {
  it("blocks your own report", () => {
    expect(
      supportBlockedReason({ viewerId: "a", ownerId: "a", status: "submitted" }),
    ).toMatch(/own report/i);
  });

  it("blocks a resolved report", () => {
    expect(
      supportBlockedReason({ viewerId: "a", ownerId: "b", status: "resolved" }),
    ).toMatch(/closed/i);
  });

  it("blocks a rejected report", () => {
    expect(
      supportBlockedReason({ viewerId: "a", ownerId: "b", status: "rejected" }),
    ).toMatch(/closed/i);
  });

  it("allows another citizen while the report is open", () => {
    expect(
      supportBlockedReason({ viewerId: "a", ownerId: "b", status: "submitted" }),
    ).toBeNull();
    expect(
      supportBlockedReason({ viewerId: "a", ownerId: "b", status: "in_progress" }),
    ).toBeNull();
  });
});
