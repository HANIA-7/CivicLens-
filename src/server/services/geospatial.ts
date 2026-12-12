import "server-only";
import type { Category, Hotspot, PublicComplaint, SessionUserLike, Status } from "./types";
import { getSupabaseAdmin } from "../supabase-admin";
import { AppError } from "../errors";
import { logger } from "../logger";

export async function nearbyComplaints(params: {
  latitude: number;
  longitude: number;
  radius: number;
  category?: Category;
  status?: Status;
}): Promise<PublicComplaint[]> {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin.rpc("nearby_complaints", {
    p_lat: params.latitude,
    p_lng: params.longitude,
    p_radius_m: params.radius,
    p_category: params.category ?? null,
    p_status: params.status ?? null,
  });

  if (error) {
    logger.error("nearby_complaints failed", { message: error.message });
    throw new AppError("INTERNAL_ERROR", "Could not load nearby reports");
  }

  return ((data ?? []) as Array<Record<string, unknown>>).map((row) => ({
    id: row.id as string,
    title: row.title as string,
    category: row.category as Category,
    status: row.status as Status,
    severity: (row.severity as PublicComplaint["severity"]) ?? null,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    created_at: row.created_at as string,
    distance_m: Number(row.distance_m),
  }));
}

export async function civicHotspots(params: {
  minReports?: number;
  radius?: number;
  days?: number;
}): Promise<Hotspot[]> {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin.rpc("civic_hotspots", {
    p_min_reports: params.minReports ?? 3,
    p_radius_m: params.radius ?? 300,
    p_days: params.days ?? 90,
  });

  if (error) {
    logger.error("civic_hotspots failed", { message: error.message });
    throw new AppError("INTERNAL_ERROR", "Could not compute hotspots");
  }

  return ((data ?? []) as Array<Record<string, unknown>>).map((row) => ({
    cluster_id: Number(row.cluster_id),
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    report_count: Number(row.report_count),
    latest_report: row.latest_report as string,
    max_severity: (row.max_severity as string) ?? null,
    avg_severity_rank: row.avg_severity_rank === null ? null : Number(row.avg_severity_rank),
    category_counts: (row.category_counts as Record<string, number>) ?? {},
    complaint_ids: Array.isArray(row.complaint_ids) ? (row.complaint_ids as string[]) : [],
  }));
}

/** Map feed: public fields only, never user identity. */
export async function publicMapFeed(params: {
  status?: Status;
  category?: Category;
  days?: number;
  viewer?: SessionUserLike | null;
}): Promise<PublicComplaint[]> {
  const admin = getSupabaseAdmin();
  let query = admin
    .from("complaints")
    .select("id, title, category, status, severity, latitude, longitude, created_at, user_id")
    .neq("status", "rejected")
    .limit(2000);

  if (params.status) query = query.eq("status", params.status);
  if (params.category) query = query.eq("category", params.category);
  if (params.days) {
    const since = new Date(Date.now() - params.days * 86_400_000).toISOString();
    query = query.gte("created_at", since);
  }

  const { data, error } = await query;
  if (error) {
    logger.error("map feed failed", { message: error.message });
    throw new AppError("INTERNAL_ERROR", "Could not load the map data");
  }

  const viewer = params.viewer ?? null;
  return ((data ?? []) as Array<Record<string, unknown>>).map((row) => ({
    id: row.id as string,
    title: row.title as string,
    category: row.category as Category,
    status: row.status as Status,
    severity: (row.severity as PublicComplaint["severity"]) ?? null,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    created_at: row.created_at as string,
    is_owner: viewer ? viewer.id === row.user_id || viewer.role === "admin" : false,
  }));
}
