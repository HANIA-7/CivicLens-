import "server-only";
import type { ComplaintFilters, Pagination } from "@/validators/common";
import type { Category, Complaint, HistoryEntry, PriorityBreakdown, Severity, SessionUserLike, Status } from "./types";
import { getSupabaseAdmin } from "../supabase-admin";
import { AppError, conflict, notFound } from "../errors";
import { logger } from "../logger";
import { assertStatusTransition } from "./complaint";
import { computePriority } from "./priority";
import { recalculatePriorityWithNeighbours } from "./priority-refresh";

export async function listAllComplaints(params: {
  filters: ComplaintFilters;
  pagination: Pagination;
}) {
  const { listComplaints } = await import("./complaint");
  return listComplaints(params);
}

/** Atomic status change: history row + notification are written by the SQL function. */
export async function changeStatus(params: {
  complaintId: string;
  admin: SessionUserLike;
  status: Status;
  remarks?: string;
}): Promise<Complaint> {
  const admin = getSupabaseAdmin();
  const { data: current, error } = await admin
    .from("complaints")
    .select("id, user_id, status")
    .eq("id", params.complaintId)
    .maybeSingle();

  if (error) throw new AppError("INTERNAL_ERROR", "Could not load the report");
  if (!current) throw notFound("Report not found");
  const row = current as { id: string; user_id: string; status: Status };

  assertStatusTransition(row.status, params.status);

  // Resolving from the normal form is allowed, but the history must say that
  // no after-photo evidence was used.
  const remarks =
    params.status === "resolved" && !params.remarks?.trim()
      ? "Marked fixed from the status form. No after-photo evidence was recorded."
      : (params.remarks ?? null);

  const { data, error: rpcError } = await admin.rpc("change_complaint_status", {
    p_complaint_id: params.complaintId,
    p_new_status: params.status,
    p_changed_by: params.admin.id,
    p_remarks: remarks,
  });

  if (rpcError) {
    logger.error("change_complaint_status failed", { message: rpcError.message });
    throw new AppError("INTERNAL_ERROR", "Could not change the status", {
      reason: rpcError.message,
    });
  }

  const updated = Array.isArray(data) ? data[0] : data;
  if (!updated) throw new AppError("INTERNAL_ERROR", "Status change did not return a report");

  // Resolving one report changes the nearby count of the others.
  await recalculatePriorityWithNeighbours(params.complaintId);
  return updated as Complaint;
}

export async function overridePriority(params: {
  complaintId: string;
  admin: SessionUserLike;
  severity?: Severity;
  priorityScore?: number;
  remarks?: string;
}): Promise<Complaint> {
  const admin = getSupabaseAdmin();
  const { data: current, error } = await admin
    .from("complaints")
    .select("id, user_id, category, severity, severity_source, created_at, priority_breakdown")
    .eq("id", params.complaintId)
    .maybeSingle();

  if (error) throw new AppError("INTERNAL_ERROR", "Could not load the report");
  if (!current) throw notFound("Report not found");

  const row = current as unknown as {
    id: string;
    user_id: string;
    category: Category;
    severity: Severity | null;
    severity_source: string | null;
    created_at: string;
    priority_breakdown: PriorityBreakdown | null;
  };

  const severity = params.severity ?? row.severity;
  const computed = computePriority({
    severity,
    nearbySimilarReports: row.priority_breakdown?.nearbySimilarReports ?? 0,
    createdAt: row.created_at,
    category: row.category,
  });

  const breakdown: PriorityBreakdown = {
    ...computed,
    total: params.priorityScore ?? computed.total,
    capped: (params.priorityScore ?? computed.total) >= 100,
  };

  const patch: Record<string, unknown> = {
    priority_score: breakdown.total,
    priority_breakdown: breakdown,
    priority_source: "admin",
    priority_updated_by: params.admin.id,
    priority_updated_at: new Date().toISOString(),
  };

  if (params.severity) {
    patch.severity = params.severity;
    patch.severity_source = "admin_verified";
  }

  const { data, error: updateError } = await admin
    .from("complaints")
    .update(patch)
    .eq("id", params.complaintId)
    .select("*")
    .single();

  if (updateError || !data) {
    throw new AppError("INTERNAL_ERROR", "Could not update priority");
  }

  if (params.remarks) {
    const { error: historyError } = await admin.from("complaint_history").insert({
      complaint_id: params.complaintId,
      changed_by: params.admin.id,
      old_status: (data as { status: Status }).status,
      new_status: (data as { status: Status }).status,
      remarks: `Admin verified priority: ${params.remarks}`,
    });
    if (historyError) logger.warn("Could not add priority remark", { message: historyError.message });
  }

  return data as unknown as Complaint;
}

export async function getAdminHistory(complaintId: string): Promise<HistoryEntry[]> {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin
    .from("complaint_history")
    .select("id, complaint_id, changed_by, old_status, new_status, remarks, created_at")
    .eq("complaint_id", complaintId)
    .order("created_at", { ascending: true });
  if (error) throw new AppError("INTERNAL_ERROR", "Could not load the history");
  return (data ?? []) as unknown as HistoryEntry[];
}

export async function getStoredDuplicates(complaintId: string) {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin
    .from("duplicate_matches")
    .select("id, similar_complaint_id, similarity_score, match_reason, created_at")
    .eq("complaint_id", complaintId)
    .order("similarity_score", { ascending: false });
  if (error) throw new AppError("INTERNAL_ERROR", "Could not load duplicates");
  return data ?? [];
}

export function conflictOnSelf(complaintId: string, otherId: string) {
  if (complaintId === otherId) throw conflict("A report cannot match itself");
}
