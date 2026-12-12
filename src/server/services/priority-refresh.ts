import "server-only";
import type { Category, Severity } from "@/types";
import { getSupabaseAdmin } from "../supabase-admin";
import { logger } from "../logger";
import { computePriority } from "./priority";

interface PriorityRow {
  id: string;
  severity: Severity | null;
  category: Category;
  created_at: string;
  priority_source: "system" | "admin";
  supporters_count: number | null;
}

/**
 * Recomputes the system priority of one report. The nearby count and the
 * supporter count come from the database, so nothing is ever guessed.
 * Admin overrides are never touched.
 */
export async function recalculatePriority(complaintId: string): Promise<void> {
  const admin = getSupabaseAdmin();

  const { data, error } = await admin
    .from("complaints")
    .select("id, severity, category, created_at, priority_source, supporters_count")
    .eq("id", complaintId)
    .maybeSingle();

  if (error) {
    logger.warn("Priority refresh could not read the report", { message: error.message });
    return;
  }
  const row = data as unknown as PriorityRow | null;
  if (!row || row.priority_source === "admin") return;

  const { data: nearby, error: nearbyError } = await admin.rpc("nearby_open_count", {
    p_complaint_id: complaintId,
  });

  if (nearbyError) {
    logger.warn("Priority refresh could not count nearby reports", { message: nearbyError.message });
    return;
  }

  const breakdown = computePriority({
    severity: row.severity,
    nearbySimilarReports: Number(nearby ?? 0),
    supporters: Number(row.supporters_count ?? 0),
    createdAt: row.created_at,
    category: row.category,
  });

  const { error: updateError } = await admin
    .from("complaints")
    .update({ priority_score: breakdown.total, priority_breakdown: breakdown })
    .eq("id", complaintId)
    .eq("priority_source", "system");

  if (updateError) {
    logger.warn("Priority refresh could not save the score", { message: updateError.message });
  }
}

/** The report and the same-category open reports near it, so all stay correct. */
export async function recalculatePriorityWithNeighbours(complaintId: string): Promise<void> {
  await recalculatePriority(complaintId);

  const admin = getSupabaseAdmin();
  const { data, error } = await admin.rpc("nearby_open_ids", { p_complaint_id: complaintId });
  if (error || !Array.isArray(data)) return;

  await Promise.all(
    (data as string[]).map((id) => recalculatePriority(id).catch(() => undefined)),
  );
}
