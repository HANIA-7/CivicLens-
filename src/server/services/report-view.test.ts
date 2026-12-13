import { describe, expect, it } from "vitest";
import {
  PRIVATE_REPORT_KEYS,
  buildReportDetail,
  canViewReport,
  type BuildDetailInput,
} from "./report-view";
import type { PriorityBreakdown } from "@/types";

const breakdown: PriorityBreakdown = {
  severity: 30,
  nearbySimilar: 10,
  supporters: 0,
  recency: 8,
  categoryRisk: 5,
  total: 53,
  severityValue: "medium",
  nearbySimilarReports: 2,
  supportersCount: 0,
  ageDays: 1,
  category: "garbage_sanitation",
  capped: false,
};

const row: BuildDetailInput["row"] = {
  id: "complaint-1",
  user_id: "owner-1",
  title: "Overflowing bin",
  description: "The bin near the park has not been emptied for a week.",
  category: "garbage_sanitation",
  image_path: "owner-1/complaint-1/photo.jpg",
  latitude: 22.53,
  longitude: 88.32,
  address_text: "Park gate",
  severity: "medium",
  severity_source: "ai_suggested",
  priority_score: 53,
  priority_breakdown: breakdown,
  status: "under_review",
  supporters_count: 1,
  created_at: "2026-12-01T10:00:00.000Z",
  updated_at: "2026-12-02T10:00:00.000Z",
  reporter_phone: "+919876543210",
};

const owner = { id: "owner-1", role: "citizen" as const };
const stranger = { id: "citizen-2", role: "citizen" as const };
const admin = { id: "admin-1", role: "admin" as const };

function detailFor(viewer: { id: string; role: "citizen" | "admin" }) {
  return buildReportDetail({
    row,
    viewer,
    imageUrl: "https://example.test/signed.jpg",
    history: [
      {
        old_status: "submitted",
        new_status: "under_review",
        remarks: "Admin note: duplicate of #12",
        created_at: "2026-12-02T10:00:00.000Z",
      },
    ],
    analysis: {
      summary: "A full bin.",
      evidence_description: "Garbage around a bin.",
      suggested_severity: "medium",
      confidence_score: 0.8,
    },
    resolution: null,
  });
}

describe("report detail whitelist", () => {
  it("never includes a private key for another citizen", () => {
    const json = JSON.stringify(detailFor(stranger));
    for (const key of PRIVATE_REPORT_KEYS) {
      expect(json.includes(`"${key}"`), `leaked ${key}`).toBe(false);
    }
    expect(json).not.toContain("owner-1");
    expect(json).not.toContain("Admin note");
  });

  it("hides the priority breakdown and edit controls from another citizen", () => {
    const detail = detailFor(stranger);
    expect(detail.priority_reasons).toBeNull();
    expect(detail.can_edit).toBe(false);
    expect(detail.is_owner).toBe(false);
    expect(detail.reporter_label).toBe("Reported by a citizen");
  });

  it("keeps owner-only extras for the owner", () => {
    const detail = detailFor(owner);
    expect(detail.is_owner).toBe(true);
    expect(detail.priority_reasons?.length).toBeGreaterThan(0);
    expect(detail.history[0]?.note).toContain("Admin note");
  });

  it("still never includes the raw user id, even for the owner", () => {
    expect(JSON.stringify(detailFor(owner))).not.toContain("user_id");
  });

  it("never shows the reporter phone to another citizen", () => {
    const detail = detailFor(stranger);
    expect(detail.reporter_phone).toBeUndefined();
    expect(JSON.stringify(detail)).not.toContain("9876543210");
  });

  it("shows the reporter phone to the owner and to an admin", () => {
    expect(detailFor(owner).reporter_phone).toBe("+919876543210");
    expect(detailFor(admin).reporter_phone).toBe("+919876543210");
  });

  it("shows a confirmed after photo to everyone", () => {
    const detail = buildReportDetail({
      row,
      viewer: stranger,
      imageUrl: null,
      history: [],
      analysis: null,
      resolution: { after_image_url: "https://example.test/after.jpg", decided_at: null },
    });
    expect(detail.resolution?.after_image_url).toBe("https://example.test/after.jpg");
  });
});

describe("rejected reports", () => {
  it("open normally for the owner and an admin", () => {
    expect(canViewReport("rejected", "owner-1", owner)).toBe(true);
    expect(canViewReport("rejected", "owner-1", admin)).toBe(true);
  });

  it("look missing to another citizen", () => {
    expect(canViewReport("rejected", "owner-1", stranger)).toBe(false);
  });

  it("every other status is readable by any signed-in person", () => {
    for (const status of ["submitted", "under_review", "in_progress", "resolved"] as const) {
      expect(canViewReport(status, "owner-1", stranger)).toBe(true);
    }
  });
});
