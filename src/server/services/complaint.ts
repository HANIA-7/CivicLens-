import "server-only";
import { editWindowOpen } from "./rules";
import type { ComplaintFilters, Pagination } from "@/validators/common";
import type {
  Complaint,
  DuplicateCandidate,
  HistoryEntry,
  Paged,
  PublicComplaint,
  SessionUserLike,
  Status,
} from "./types";
import { getSupabaseAdmin } from "../supabase-admin";
import { AppError, badRequest, conflict, forbidden, notFound } from "../errors";
import { logger } from "../logger";
import { createSignedImageUrl, createSignedImageUrls, deleteComplaintImage } from "./storage";
import { computePriority } from "./priority";
import { recalculatePriority } from "./priority-refresh";
import { canTransition, transitionError } from "./status";
import { assertOwnerOrAdmin } from "./helpers";

const BASE_COLUMNS =
  "id, user_id, title, description, category, image_path, latitude, longitude, address_text, severity, severity_source, priority_score, priority_breakdown, priority_source, priority_updated_by, priority_updated_at, status, created_at, updated_at";
const COMPLAINT_COLUMNS = BASE_COLUMNS.replace(
  "status,",
  "status, supporters_count,",
);

/**
 * True when migration 0003 is applied. Cached per process.
 * Before it is applied the app still reads and writes reports, without the
 * newer fields, instead of failing the whole page.
 */
let schemaV2: Promise<boolean> | null = null;

async function hasSchemaV2(): Promise<boolean> {
  if (!schemaV2) {
    schemaV2 = (async () => {
      try {
        const admin = getSupabaseAdmin();
        const { error } = await admin
          .from("complaints")
          .select("supporters_count, severity_rank")
          .limit(1);
        return !error;
      } catch {
        return false;
      }
    })();
  }
  return schemaV2;
}

function missingColumn(error: { code?: string } | null): boolean {
  return error?.code === "42703" || error?.code === "PGRST204";
}

export interface CreateComplaintInput {
  id?: string;
  title: string;
  description: string;
  category: Complaint["category"];
  latitude: number;
  longitude: number;
  addressText?: string;
  imagePath: string;
  /** Snapshot of the reporter's typed number. Never verified by OTP. */
  reporterPhone?: string | null;
}

/** Inserts the complaint and its first history row through an atomic SQL function. */
export async function createComplaint(userId: string, input: CreateComplaintInput): Promise<Complaint> {
  const admin = getSupabaseAdmin();
  const id = input.id ?? crypto.randomUUID();
  const priority = computePriority({
    severity: null,
    nearbySimilarReports: 0,
    createdAt: new Date(),
    category: input.category,
  });

  const { data, error } = await admin.rpc("create_complaint", {
    p_id: id,
    p_user_id: userId,
    p_title: input.title,
    p_description: input.description,
    p_category: input.category,
    p_image_path: input.imagePath,
    p_latitude: input.latitude,
    p_longitude: input.longitude,
    p_address_text: input.addressText ?? null,
    p_priority_score: priority.total,
    p_priority_breakdown: priority,
    p_reporter_phone: input.reporterPhone ?? null,
  });

  if (error) {
    // Same idempotency key twice: return the report that already exists.
    if (error.code === "23505") {
      const { data: existing } = await admin
        .from("complaints")
        .select(COMPLAINT_COLUMNS)
        .eq("id", id)
        .eq("user_id", userId)
        .maybeSingle();
      if (existing) return existing as unknown as Complaint;
    }
    logger.error("create_complaint failed", { message: error.message });
    throw new AppError("INTERNAL_ERROR", "Could not save the report. Please try again.", {
      reason: error.message,
    });
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new AppError("INTERNAL_ERROR", "The report could not be created");

  // Nearby reports are known only after the row exists, so score it now.
  await recalculatePriority(id);
  const { data: scored } = await admin
    .from("complaints")
    .select(COMPLAINT_COLUMNS)
    .eq("id", id)
    .maybeSingle();

  return (scored ?? row) as Complaint;
}

export async function getComplaintForViewer(
  complaintId: string,
  viewer: SessionUserLike,
): Promise<Complaint> {
  const admin = getSupabaseAdmin();
  const baseColumns = (await hasSchemaV2()) ? COMPLAINT_COLUMNS : BASE_COLUMNS;
  // Only the owner and admins reach this function, so the snapshot number is
  // allowed here and nowhere else.
  const primary = await admin
    .from("complaints")
    .select(`${baseColumns}, reporter_phone`)
    .eq("id", complaintId)
    .maybeSingle();

  let data: unknown = primary.data;
  let error: { code?: string } | null = primary.error;

  if (missingColumn(primary.error)) {
    const retry = await admin
      .from("complaints")
      .select(BASE_COLUMNS)
      .eq("id", complaintId)
      .maybeSingle();
    data = retry.data;
    error = retry.error;
  }

  if (error) throw new AppError("INTERNAL_ERROR", "Could not load the report");
  if (!data) throw notFound("Report not found");

  const row = data as unknown as Complaint;
  row.supporters_count = Number(row.supporters_count ?? 0);
  assertOwnerOrAdmin(viewer, row.user_id);

  const [imageUrl, reporter] = await Promise.all([
    createSignedImageUrl(row.image_path),
    admin.from("profiles").select("full_name").eq("id", row.user_id).maybeSingle(),
  ]);

  return {
    ...row,
    image_url: imageUrl,
    reporter_name: (reporter.data?.full_name as string | undefined) ?? null,
  };
}

export async function listComplaints(params: {
  filters: ComplaintFilters;
  pagination: Pagination;
  userId?: string;
  /** Admin lists show only "phone provided: yes/no", never the number. */
  includePhoneFlag?: boolean;
}): Promise<Paged<Complaint>> {
  const admin = getSupabaseAdmin();
  const { filters, pagination, userId, includePhoneFlag } = params;
  const from = (pagination.page - 1) * pagination.pageSize;
  const to = from + pagination.pageSize - 1;

  const v2 = await hasSchemaV2();
  const columns = `${v2 ? COMPLAINT_COLUMNS : BASE_COLUMNS}${
    includePhoneFlag ? ", reporter_phone" : ""
  }`;
  let query = admin.from("complaints").select(columns, { count: "exact" });
  if (userId) query = query.eq("user_id", userId);
  if (filters.status) query = query.eq("status", filters.status);
  if (filters.category) query = query.eq("category", filters.category);
  if (filters.severity) query = query.eq("severity", filters.severity);
  if (filters.from) query = query.gte("created_at", filters.from);
  if (filters.to) query = query.lte("created_at", filters.to);
  if (filters.q) {
    const term = filters.q.replace(/[%,]/g, " ").trim();
    if (term) query = query.or(`title.ilike.%${term}%,description.ilike.%${term}%`);
  }
  if (filters.bbox) {
    const [minLng, minLat, maxLng, maxLat] = filters.bbox;
    query = query
      .gte("longitude", minLng)
      .lte("longitude", maxLng)
      .gte("latitude", minLat)
      .lte("latitude", maxLat);
  }

  switch (filters.sort) {
    case "oldest":
      query = query.order("created_at", { ascending: true });
      break;
    case "priority":
      // Score first, then severity rank, then the newest report.
      query = query.order("priority_score", { ascending: false });
      if (v2) query = query.order("severity_rank", { ascending: false });
      query = query.order("created_at", { ascending: false });
      break;
    case "severity": {
      if (v2) query = query.order("severity_rank", { ascending: false });
      query = query.order("priority_score", { ascending: false });
      query = query.order("created_at", { ascending: false });
      break;
    }
    default:
      query = query.order("created_at", { ascending: false });
  }

  const { data, error, count } = await query.range(from, to);
  if (error) {
    logger.error("listComplaints failed", { message: error.message });
    throw new AppError("INTERNAL_ERROR", "Could not load reports");
  }

  const rows = (data ?? []) as unknown as Array<Complaint & { reporter_phone?: string | null }>;
  const urls = await createSignedImageUrls(rows.map((row) => row.image_path));
  const items = rows.map((row) => {
    const { reporter_phone: phone, ...rest } = row;
    return {
      ...rest,
      supporters_count: Number(row.supporters_count ?? 0),
      image_url: urls.get(row.image_path) ?? null,
      ...(includePhoneFlag ? { reporter_phone_provided: Boolean(phone) } : {}),
    };
  });

  const total = count ?? items.length;
  return {
    items,
    page: pagination.page,
    pageSize: pagination.pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pagination.pageSize)),
  };
}

export async function updateOwnComplaint(params: {
  complaintId: string;
  viewer: SessionUserLike;
  title?: string;
  description?: string;
}): Promise<Complaint> {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin
    .from("complaints")
    .select("user_id, status")
    .eq("id", params.complaintId)
    .maybeSingle();

  if (error) throw new AppError("INTERNAL_ERROR", "Could not load the report");
  if (!data) throw notFound("Report not found");

  const row = data as { user_id: string; status: Status };
  if (row.user_id !== params.viewer.id) throw forbidden("Only the reporter can edit this report");
  if (row.status !== "submitted") {
    throw conflict("Reports can only be edited while they are still submitted");
  }
  if (!editWindowOpen(row.status)) throw conflict("This report can no longer be edited");

  const patch: Record<string, string> = {};
  if (params.title !== undefined) patch.title = params.title;
  if (params.description !== undefined) patch.description = params.description;
  if (Object.keys(patch).length === 0) throw badRequest("Nothing to update");

  const { data: updated, error: updateError } = await admin
    .from("complaints")
    .update(patch)
    .eq("id", params.complaintId)
    .eq("user_id", params.viewer.id)
    .eq("status", "submitted")
    .select(COMPLAINT_COLUMNS)
    .single();

  if (updateError || !updated) {
    throw new AppError("INTERNAL_ERROR", "Could not update the report");
  }

  const complaint = updated as unknown as Complaint;
  return { ...complaint, image_url: await createSignedImageUrl(complaint.image_path) };
}

export async function getHistory(complaintId: string, viewer: SessionUserLike) {
  await assertViewable(complaintId, viewer);
  const admin = getSupabaseAdmin();
  const { data, error } = await admin
    .from("complaint_history")
    .select("id, complaint_id, changed_by, old_status, new_status, remarks, created_at")
    .eq("complaint_id", complaintId)
    .order("created_at", { ascending: true });

  if (error) throw new AppError("INTERNAL_ERROR", "Could not load the history");
  return (data ?? []) as unknown as HistoryEntry[];
}

export async function assertViewable(complaintId: string, viewer: SessionUserLike) {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin
    .from("complaints")
    .select("user_id, status, category")
    .eq("id", complaintId)
    .maybeSingle();
  if (error) throw new AppError("INTERNAL_ERROR", "Could not load the report");
  if (!data) throw notFound("Report not found");
  assertOwnerOrAdmin(viewer, (data as { user_id: string }).user_id);
  return data as { user_id: string; status: Status; category: Complaint["category"] };
}

/** Owner or admin only, and only while the report can still be edited. */
export function editableStatus(status: Status) {
  return status === "submitted";
}

export function assertStatusTransition(from: Status, to: Status) {
  if (!canTransition(from, to)) throw conflict(transitionError(from, to));
}

export async function deleteOwnComplaint(complaintId: string, userId: string) {
  const admin = getSupabaseAdmin();
  const { data } = await admin
    .from("complaints")
    .select("user_id, image_path, status")
    .eq("id", complaintId)
    .maybeSingle();
  if (!data) throw notFound("Report not found");
  const row = data as { user_id: string; image_path: string; status: Status };
  if (row.user_id !== userId) throw forbidden();
  if (row.status !== "submitted") throw conflict("Only submitted reports can be deleted");

  const { error } = await admin.from("complaints").delete().eq("id", complaintId).eq("user_id", userId);
  if (error) throw new AppError("INTERNAL_ERROR", "Could not delete the report");
  await deleteComplaintImage(row.image_path);
  return { id: complaintId };
}

export async function listPublicComplaints(): Promise<PublicComplaint[]> {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin
    .from("complaints")
    .select("id, title, category, status, severity, latitude, longitude, created_at")
    .neq("status", "rejected")
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) throw new AppError("INTERNAL_ERROR", "Could not load the map data");
  return (data ?? []) as unknown as PublicComplaint[];
}

export type { DuplicateCandidate };
