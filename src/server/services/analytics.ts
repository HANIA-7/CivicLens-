import "server-only";
import { CATEGORIES, HIGH_PRIORITY_THRESHOLD, STATUSES } from "@/lib/constants";
import type { Category, Status } from "./types";
import { getSupabaseAdmin } from "../supabase-admin";
import { AppError } from "../errors";
import { logger } from "../logger";

export interface DashboardSummary {
  total: number;
  byStatus: Record<Status, number>;
  highPriority: number;
  last30Days: number;
  resolvedLast30Days: number;
  recent: Array<{
    id: string;
    title: string;
    status: Status;
    category: Category;
    priority_score: number;
    created_at: string;
  }>;
}

export interface TrendPoint {
  date: string;
  count: number;
}

export interface AnalyticsSummary extends DashboardSummary {
  byCategory: Array<{ category: Category; count: number }>;
  trend: TrendPoint[];
  severityDistribution: Array<{ severity: string; count: number }>;
  avgPriority: number;
}

function emptyStatusCounts(): Record<Status, number> {
  return STATUSES.reduce((acc, status) => ({ ...acc, [status]: 0 }), {} as Record<Status, number>);
}

function dayKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function buildTrend(
  rows: Array<{ created_at: string }>,
  days: number,
): TrendPoint[] {
  const counts = new Map<string, number>();
  const today = new Date();
  for (let index = days - 1; index >= 0; index -= 1) {
    const date = new Date(today.getTime() - index * 86_400_000);
    counts.set(dayKey(date), 0);
  }
  for (const row of rows) {
    const key = row.created_at.slice(0, 10);
    if (counts.has(key)) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()].map(([date, count]) => ({ date, count }));
}

async function loadAllComplaintRows() {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin
    .from("complaints")
    .select("id, title, status, category, severity, priority_score, created_at, updated_at")
    .order("created_at", { ascending: false })
    .limit(5000);

  if (error) {
    logger.error("analytics query failed", { message: error.message });
    throw new AppError("INTERNAL_ERROR", "Could not load statistics");
  }
  return (data ?? []) as unknown as Array<{
    id: string;
    title: string;
    status: Status;
    category: Category;
    severity: string | null;
    priority_score: number;
    created_at: string;
    updated_at: string;
  }>;
}

export async function getDashboardSummary(): Promise<DashboardSummary> {
  const rows = await loadAllComplaintRows();
  const byStatus = emptyStatusCounts();
  for (const row of rows) byStatus[row.status] = (byStatus[row.status] ?? 0) + 1;

  const since = Date.now() - 30 * 86_400_000;
  const last30Days = rows.filter((row) => Date.parse(row.created_at) >= since).length;
  const resolvedLast30Days = rows.filter(
    (row) => row.status === "resolved" && Date.parse(row.updated_at) >= since,
  ).length;

  return {
    total: rows.length,
    byStatus,
    highPriority: rows.filter(
      (row) => row.priority_score >= HIGH_PRIORITY_THRESHOLD && row.status !== "rejected",
    ).length,
    last30Days,
    resolvedLast30Days,
    recent: rows.slice(0, 5).map((row) => ({
      id: row.id,
      title: row.title,
      status: row.status,
      category: row.category,
      priority_score: row.priority_score,
      created_at: row.created_at,
    })),
  };
}

export async function getAnalytics(): Promise<AnalyticsSummary> {
  const rows = await loadAllComplaintRows();
  const summary = await getDashboardSummary();

  const categoryCounts = CATEGORIES.map((category) => ({
    category,
    count: rows.filter((row) => row.category === category).length,
  })).filter((entry) => entry.count > 0);

  const severityMap = new Map<string, number>();
  for (const row of rows) {
    if (!row.severity) continue;
    severityMap.set(row.severity, (severityMap.get(row.severity) ?? 0) + 1);
  }

  const prioritySum = rows.reduce((total, row) => total + (row.priority_score ?? 0), 0);

  return {
    ...summary,
    byCategory: categoryCounts,
    trend: buildTrend(rows, 30),
    severityDistribution: [...severityMap.entries()].map(([severity, count]) => ({
      severity,
      count,
    })),
    avgPriority: rows.length ? Math.round((prioritySum / rows.length) * 10) / 10 : 0,
  };
}
