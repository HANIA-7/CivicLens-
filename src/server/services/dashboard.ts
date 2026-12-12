import "server-only";
import { STATUSES, type Status } from "@/lib/constants";
import { getSupabaseAdmin } from "../supabase-admin";
import { AppError } from "../errors";
import { logger } from "../logger";

export interface DashboardCardStats {
  value: number;
  previous: number;
  daily: Array<{ date: string; count: number }>;
}

export interface DashboardStats {
  periodDays: number;
  total: DashboardCardStats;
  resolved: DashboardCardStats;
  inProgress: DashboardCardStats;
  thisWeek: DashboardCardStats;
  trend: Array<{ date: string; count: number }>;
  statusCounts: Record<Status, number>;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function asNumber(value: unknown): number {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
}

function asDaily(value: unknown): Array<{ date: string; count: number }> {
  if (!Array.isArray(value)) return [];
  return value.map((point) => {
    const row = asRecord(point);
    return { date: String(row.date ?? ""), count: asNumber(row.count) };
  });
}

function asCard(value: unknown): DashboardCardStats {
  const row = asRecord(value);
  return {
    value: asNumber(row.value),
    previous: asNumber(row.previous),
    daily: asDaily(row.daily),
  };
}

/** Turns the dashboard_stats() JSON into typed numbers. Pure, so it is tested. */
export function parseDashboardStats(raw: unknown): DashboardStats {
  const root = asRecord(raw);
  const statusRecord = asRecord(root.statusCounts);
  const statusCounts = STATUSES.reduce(
    (acc, status) => ({ ...acc, [status]: asNumber(statusRecord[status]) }),
    {} as Record<Status, number>,
  );

  return {
    periodDays: asNumber(root.periodDays) || 30,
    total: asCard(root.total),
    resolved: asCard(root.resolved),
    inProgress: asCard(root.inProgress),
    thisWeek: asCard(root.thisWeek),
    trend: asDaily(root.trend),
    statusCounts,
  };
}

/**
 * Card values, previous-period values, daily sparklines and the trend chart.
 * `userId` null means the whole city (admin dashboard).
 */
export async function getDashboardStats(params: {
  userId: string | null;
  days: number;
}): Promise<DashboardStats> {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin.rpc("dashboard_stats", {
    p_user_id: params.userId,
    p_days: params.days,
  });

  if (error) {
    logger.error("dashboard_stats failed", { message: error.message });
    throw new AppError("INTERNAL_ERROR", "Could not load your dashboard numbers");
  }

  return parseDashboardStats(data);
}
