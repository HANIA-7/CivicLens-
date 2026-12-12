import "server-only";
import { STATUSES, type Status } from "@/lib/constants";
import { getSupabaseAdmin } from "../supabase-admin";
import { AppError } from "../errors";
import { logger } from "../logger";

export interface CitizenCounts {
  total: number;
  byStatus: Record<Status, number>;
  open: number;
  fixed: number;
  waiting: number;
}

/**
 * Counts with COUNT(*) queries, never by loading a page of rows.
 * Each status is one small aggregate request in parallel.
 */
export async function getCitizenCounts(userId: string): Promise<CitizenCounts> {
  const admin = getSupabaseAdmin();

  const results = await Promise.all(
    STATUSES.map((status) =>
      admin
        .from("complaints")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("status", status),
    ),
  );

  const byStatus = {} as Record<Status, number>;
  results.forEach((result, index) => {
    if (result.error) {
      logger.error("Citizen count failed", { message: result.error.message });
      throw new AppError("INTERNAL_ERROR", "Could not load your report counts");
    }
    byStatus[STATUSES[index] as Status] = result.count ?? 0;
  });

  const total = Object.values(byStatus).reduce((sum, value) => sum + value, 0);
  const open = byStatus.submitted + byStatus.under_review + byStatus.in_progress;

  return {
    total,
    byStatus,
    open,
    fixed: byStatus.resolved,
    waiting: byStatus.submitted + byStatus.under_review,
  };
}
