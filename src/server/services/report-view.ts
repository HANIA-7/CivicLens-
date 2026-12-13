import "server-only";
import type {
  AiAnalysis,
  Category,
  PriorityBreakdown,
  SessionUserLike,
  Severity,
  Status,
} from "./types";
import { getSupabaseAdmin } from "../supabase-admin";
import { AppError, notFound } from "../errors";
import { logger } from "../logger";
import { createSignedImageUrl } from "./storage";
import { priorityReasons } from "@/lib/priority";

/** The only complaint fields another signed-in citizen may receive. */
export interface ReportDetailForViewer {
  id: string;
  title: string;
  description: string;
  category: Category;
  status: Status;
  severity: Severity | null;
  severity_source: "ai_suggested" | "admin_verified" | null;
  priority_score: number;
  address_text: string | null;
  latitude: number;
  longitude: number;
  created_at: string;
  updated_at: string;
  supporters_count: number;
  image_url: string | null;
  is_owner: boolean;
  is_admin: boolean;
  reporter_label: string;
  history: Array<{
    old_status: Status | null;
    new_status: Status;
    created_at: string;
    /** Owner and admin only: the history remark. */
    note?: string;
  }>;
  ai: {
    summary: string | null;
    evidence_description: string | null;
    suggested_severity: Severity | null;
    confidence_score: number | null;
  } | null;
  resolution: {
    after_image_url: string | null;
    decided_at: string | null;
  } | null;
  /** Only the owner and admins get the score breakdown and edit controls. */
  priority_reasons: Array<{ label: string; points: number }> | null;
  can_edit: boolean;
  /**
   * The number the reporter typed. The key is absent for everybody except the
   * owner and admins. It is never OTP-verified.
   */
  reporter_phone?: string | null;
}

/** Keys that must never appear in a DTO sent to another citizen. */
export const PRIVATE_REPORT_KEYS = [
  "user_id",
  "reporter_name",
  "email",
  "full_name",
  "priority_breakdown",
  "priority_source",
  "priority_updated_by",
  "verify_notes",
  "inferred_notes",
  "admin_note",
  "changed_by",
  "remarks",
  "error_message",
  "reporter_phone",
] as const;

interface ComplaintRow {
  id: string;
  user_id: string;
  title: string;
  description: string;
  category: Category;
  image_path: string;
  latitude: number;
  longitude: number;
  address_text: string | null;
  severity: Severity | null;
  severity_source: "ai_suggested" | "admin_verified" | null;
  priority_score: number;
  priority_breakdown: PriorityBreakdown | null;
  status: Status;
  supporters_count: number;
  created_at: string;
  updated_at: string;
  reporter_phone: string | null;
}

interface HistoryRow {
  old_status: Status | null;
  new_status: Status;
  remarks: string | null;
  created_at: string;
}

/** Rejected reports look missing to everyone except their owner and admins. */
export function canViewReport(
  status: Status,
  ownerId: string,
  viewer: SessionUserLike,
): boolean {
  if (status !== "rejected") return true;
  return viewer.id === ownerId || viewer.role === "admin";
}

export interface BuildDetailInput {
  row: ComplaintRow;
  viewer: SessionUserLike;
  imageUrl: string | null;
  history: HistoryRow[];
  analysis: Pick<
    AiAnalysis,
    "summary" | "evidence_description" | "suggested_severity" | "confidence_score"
  > | null;
  resolution: { after_image_url: string | null; decided_at: string | null } | null;
}

/**
 * Whitelist mapper. It is pure so a test can prove that no private field ever
 * leaves the server, whatever the database row contains.
 */
export function buildReportDetail(input: BuildDetailInput): ReportDetailForViewer {
  const { row, viewer } = input;
  const isOwner = row.user_id === viewer.id;
  const isAdmin = viewer.role === "admin";
  const canSeePrivate = isOwner || isAdmin;

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    status: row.status,
    severity: row.severity,
    severity_source: row.severity_source,
    priority_score: Number(row.priority_score ?? 0),
    address_text: row.address_text,
    latitude: row.latitude,
    longitude: row.longitude,
    created_at: row.created_at,
    updated_at: row.updated_at,
    supporters_count: Number(row.supporters_count ?? 0),
    image_url: input.imageUrl,
    is_owner: isOwner,
    is_admin: isAdmin,
    reporter_label: "Reported by a citizen",
    history: input.history.map((entry) => ({
      old_status: entry.old_status,
      new_status: entry.new_status,
      created_at: entry.created_at,
      ...(canSeePrivate && entry.remarks ? { note: entry.remarks } : {}),
    })),
    ai: input.analysis
      ? {
          summary: input.analysis.summary,
          evidence_description: input.analysis.evidence_description,
          suggested_severity: input.analysis.suggested_severity,
          confidence_score: input.analysis.confidence_score,
        }
      : null,
    resolution: input.resolution,
    priority_reasons: canSeePrivate
      ? priorityReasons(row.priority_breakdown).map((reason) => ({
          label: reason.label,
          points: reason.points,
        }))
      : null,
    can_edit: isOwner && row.status === "submitted",
    ...(canSeePrivate ? { reporter_phone: row.reporter_phone ?? null } : {}),
  };
}

const DETAIL_COLUMNS =
  "id, user_id, title, description, category, image_path, latitude, longitude, address_text, severity, severity_source, priority_score, priority_breakdown, status, supporters_count, created_at, updated_at, reporter_phone";

/**
 * Every signed-in person can read a non-rejected report. Rejected reports stay
 * visible to their owner and to admins only, and look missing to everybody else.
 */
export async function getReportDetail(
  complaintId: string,
  viewer: SessionUserLike,
): Promise<ReportDetailForViewer> {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin
    .from("complaints")
    .select(DETAIL_COLUMNS)
    .eq("id", complaintId)
    .maybeSingle();

  if (error) {
    logger.error("Could not load report detail", { message: error.message });
    throw new AppError("INTERNAL_ERROR", "Could not load the report");
  }
  if (!data) throw notFound("Report not found");

  const row = data as unknown as ComplaintRow;
  if (!canViewReport(row.status, row.user_id, viewer)) {
    throw notFound("Report not found");
  }

  const [imageUrl, historyResult, analysisResult, resolutionResult] = await Promise.all([
    createSignedImageUrl(row.image_path),
    admin
      .from("complaint_history")
      .select("old_status, new_status, remarks, created_at")
      .eq("complaint_id", complaintId)
      .order("created_at", { ascending: true }),
    admin
      .from("ai_analyses")
      .select("summary, evidence_description, suggested_severity, confidence_score")
      .eq("complaint_id", complaintId)
      .eq("analysis_status", "completed")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    admin
      .from("resolution_checks")
      .select("after_image_path, admin_decision, decided_at")
      .eq("complaint_id", complaintId)
      .eq("admin_decision", "confirmed_resolved")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (historyResult.error) {
    logger.warn("Could not load report history", { message: historyResult.error.message });
  }

  let resolution: BuildDetailInput["resolution"] = null;
  const resolutionRow = resolutionResult.data as
    | { after_image_path: string; decided_at: string | null }
    | null;
  if (resolutionRow) {
    resolution = {
      after_image_url: await createSignedImageUrl(resolutionRow.after_image_path),
      decided_at: resolutionRow.decided_at,
    };
  }

  return buildReportDetail({
    row,
    viewer,
    imageUrl,
    history: (historyResult.data ?? []) as unknown as HistoryRow[],
    analysis: (analysisResult.data ?? null) as BuildDetailInput["analysis"],
    resolution,
  });
}
