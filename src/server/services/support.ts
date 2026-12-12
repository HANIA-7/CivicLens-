import "server-only";
import type { SupportState } from "@/types";
import { SUPPORT_RATE_LIMIT_PER_HOUR } from "@/lib/constants";
import { getSupabaseAdmin } from "../supabase-admin";
import { AppError, conflict, notFound, rateLimited } from "../errors";
import { logger } from "../logger";
import { recalculatePriorityWithNeighbours } from "./priority-refresh";
import type { SessionUserLike } from "./types";

interface SupportRow {
  user_id: string;
  status: "submitted" | "under_review" | "in_progress" | "resolved" | "rejected";
  supporters_count: number | null;
}

function isOpen(status: SupportRow["status"]) {
  return status !== "resolved" && status !== "rejected";
}

/** Rules live here so tests can check them without a database. */
export function supportBlockedReason(params: {
  viewerId: string;
  ownerId: string;
  status: SupportRow["status"];
}): string | null {
  if (params.viewerId === params.ownerId) return "You cannot say Me too to your own report";
  if (!isOpen(params.status)) return "This report is closed, so Me too is not available";
  return null;
}

async function loadRow(complaintId: string): Promise<SupportRow> {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin
    .from("complaints")
    .select("user_id, status, supporters_count")
    .eq("id", complaintId)
    .maybeSingle();

  if (error) throw new AppError("INTERNAL_ERROR", "Could not load the report");
  if (!data) throw notFound("Report not found");
  return data as unknown as SupportRow;
}

export async function getSupportState(
  complaintId: string,
  viewerId: string,
): Promise<SupportState> {
  const admin = getSupabaseAdmin();
  const row = await loadRow(complaintId);
  const { data } = await admin
    .from("complaint_supports")
    .select("id")
    .eq("complaint_id", complaintId)
    .eq("user_id", viewerId)
    .maybeSingle();

  return { supporters: Number(row.supporters_count ?? 0), supported: Boolean(data) };
}

export async function addSupport(params: {
  complaintId: string;
  viewer: SessionUserLike;
}): Promise<SupportState> {
  const admin = getSupabaseAdmin();
  const row = await loadRow(params.complaintId);

  const blocked = supportBlockedReason({
    viewerId: params.viewer.id,
    ownerId: row.user_id,
    status: row.status,
  });
  if (blocked) throw conflict(blocked);

  const oneHourAgo = new Date(Date.now() - 3_600_000).toISOString();
  const { count } = await admin
    .from("complaint_supports")
    .select("id", { count: "exact", head: true })
    .eq("user_id", params.viewer.id)
    .gte("created_at", oneHourAgo);

  if ((count ?? 0) >= SUPPORT_RATE_LIMIT_PER_HOUR) {
    throw rateLimited("You added Me too to many reports this hour. Please try again later.");
  }

  const { error } = await admin
    .from("complaint_supports")
    .insert({ complaint_id: params.complaintId, user_id: params.viewer.id });

  // A repeat click is not an error: the person already supports this report.
  if (error && error.code !== "23505") {
    logger.warn("Me too insert failed", { message: error.message });
    throw new AppError("INTERNAL_ERROR", "Could not save your Me too. Please try again.");
  }

  if (!error) await recalculatePriorityWithNeighbours(params.complaintId);
  return getSupportState(params.complaintId, params.viewer.id);
}

export async function removeSupport(params: {
  complaintId: string;
  viewer: SessionUserLike;
}): Promise<SupportState> {
  const admin = getSupabaseAdmin();
  const { error } = await admin
    .from("complaint_supports")
    .delete()
    .eq("complaint_id", params.complaintId)
    .eq("user_id", params.viewer.id);

  if (error) {
    logger.warn("Me too delete failed", { message: error.message });
    throw new AppError("INTERNAL_ERROR", "Could not remove your Me too. Please try again.");
  }

  await recalculatePriorityWithNeighbours(params.complaintId);
  return getSupportState(params.complaintId, params.viewer.id);
}

/** Nearby open reports of the same category, public fields only. */
export async function similarOpenReports(params: {
  latitude: number;
  longitude: number;
  category: string;
  viewerId: string;
}): Promise<Array<{
  id: string;
  title: string;
  category: string;
  status: string;
  severity: string | null;
  created_at: string;
  distance_m: number;
  supporters_count: number;
  supported: boolean;
}>> {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin.rpc("nearby_complaints", {
    p_lat: params.latitude,
    p_lng: params.longitude,
    p_radius_m: 150,
    p_category: params.category,
    p_status: null,
  });

  if (error) {
    logger.warn("Similar reports query failed", { message: error.message });
    throw new AppError("INTERNAL_ERROR", "Could not check nearby reports");
  }

  const rows = ((data ?? []) as Array<Record<string, unknown>>).filter((row) =>
    ["submitted", "under_review", "in_progress"].includes(String(row.status)),
  );
  if (rows.length === 0) return [];

  const ids = rows.map((row) => String(row.id));
  const [counts, supports] = await Promise.all([
    admin.from("complaints").select("id, supporters_count").in("id", ids),
    admin
      .from("complaint_supports")
      .select("complaint_id")
      .eq("user_id", params.viewerId)
      .in("complaint_id", ids),
  ]);

  const supportCount = new Map(
    ((counts.data ?? []) as Array<{ id: string; supporters_count: number }>).map((row) => [
      row.id,
      Number(row.supporters_count ?? 0),
    ]),
  );
  const supportedIds = new Set(
    ((supports.data ?? []) as Array<{ complaint_id: string }>).map((row) => row.complaint_id),
  );

  return rows.slice(0, 5).map((row) => ({
    id: String(row.id),
    title: String(row.title),
    category: String(row.category),
    status: String(row.status),
    severity: row.severity ? String(row.severity) : null,
    created_at: String(row.created_at),
    distance_m: Number(row.distance_m),
    supporters_count: supportCount.get(String(row.id)) ?? 0,
    supported: supportedIds.has(String(row.id)),
  }));
}
