import "server-only";
import { CATEGORIES, SEVERITIES, STATUSES } from "@/lib/constants";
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
  open: number;
}

export interface ParsedStats {
  total: number;
  byStatus: Record<Status, number>;
  byCategory: Array<{ category: Category; count: number }>;
  bySeverity: Array<{ severity: string; count: number }>;
  trend: TrendPoint[];
  lastNDays: number;
  resolvedLastNDays: number;
  highPriority: number;
  avgPriority: number;
  open: number;
}

export function emptyStatusCounts(): Record<Status, number> {
  return STATUSES.reduce((acc, status) => ({ ...acc, [status]: 0 }), {} as Record<Status, number>);
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function asNumber(value: unknown): number {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
}

/** Turns the complaint_stats() JSON into typed numbers. Pure, so it is tested. */
export function parseComplaintStats(raw: unknown): ParsedStats {
  const root = asRecord(raw);

  const statusRecord = asRecord(root.byStatus);
  const byStatus = emptyStatusCounts();
  for (const status of STATUSES) byStatus[status] = asNumber(statusRecord[status]);

  const categoryRecord = asRecord(root.byCategory);
  const byCategory = CATEGORIES.map((category) => ({
    category,
    count: asNumber(categoryRecord[category]),
  })).filter((entry) => entry.count > 0);

  const severityRecord = asRecord(root.bySeverity);
  const bySeverity = SEVERITIES.map((severity) => ({
    severity,
    count: asNumber(severityRecord[severity]),
  })).filter((entry) => entry.count > 0);

  const trend = Array.isArray(root.trend)
    ? (root.trend as Array<Record<string, unknown>>).map((point) => ({
        date: String(point.date ?? ""),
        count: asNumber(point.count),
      }))
    : [];

  const open = byStatus.submitted + byStatus.under_review + byStatus.in_progress;

  return {
    total: asNumber(root.total),
    byStatus,
    byCategory,
    bySeverity,
    trend,
    lastNDays: asNumber(root.lastNDays),
    resolvedLastNDays: asNumber(root.resolvedLastNDays),
    highPriority: asNumber(root.highPriority),
    avgPriority: asNumber(root.avgPriority),
    open,
  };
}

async function loadStats(days = 30): Promise<ParsedStats> {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin.rpc("complaint_stats", { p_days: days });

  if (error) {
    logger.error("complaint_stats failed", { message: error.message });
    throw new AppError(
      "INTERNAL_ERROR",
      "Could not load statistics. Please refresh the page.",
    );
  }
  return parseComplaintStats(data);
}

async function loadRecent(limit = 5): Promise<DashboardSummary["recent"]> {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin
    .from("complaints")
    .select("id, title, status, category, priority_score, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    logger.warn("recent reports query failed", { message: error.message });
    return [];
  }
  return (data ?? []) as unknown as DashboardSummary["recent"];
}

export async function getDashboardSummary(): Promise<DashboardSummary> {
  const [stats, recent] = await Promise.all([loadStats(), loadRecent(5)]);
  return {
    total: stats.total,
    byStatus: stats.byStatus,
    highPriority: stats.highPriority,
    last30Days: stats.lastNDays,
    resolvedLast30Days: stats.resolvedLastNDays,
    recent,
  };
}

export async function getAnalytics(): Promise<AnalyticsSummary> {
  const [stats, recent] = await Promise.all([loadStats(30), loadRecent(5)]);
  return {
    total: stats.total,
    byStatus: stats.byStatus,
    highPriority: stats.highPriority,
    last30Days: stats.lastNDays,
    resolvedLast30Days: stats.resolvedLastNDays,
    byCategory: stats.byCategory,
    trend: stats.trend,
    severityDistribution: stats.bySeverity,
    avgPriority: stats.avgPriority,
    open: stats.open,
    recent,
  };
}
