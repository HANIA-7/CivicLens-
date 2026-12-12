import "server-only";
import type { Category, Severity, Status } from "@/types";
import { HOME_PIN_LIMIT } from "@/lib/constants";
import { priorityReasons, type PriorityReason } from "@/lib/priority";
import { getSupabaseAdmin } from "../supabase-admin";
import { AppError } from "../errors";
import { logger } from "../logger";

export interface HomeCounters {
  total: number;
  resolved: number;
  inProgress: number;
  thisWeek: number;
  open: number;
}

export interface HomePin {
  latitude: number;
  longitude: number;
  category: Category;
  status: Status;
  urgent: boolean;
}

/** The public card. Nothing here can identify a person or a report. */
export interface HomeTopReport {
  category: Category;
  status: Status;
  severity: Severity | null;
  priority_score: number;
  supporters_count: number;
  created_at: string;
  reasons: PriorityReason[];
}

export interface HomeFeed {
  counters: HomeCounters;
  pins: HomePin[];
  topReport: HomeTopReport | null;
}

function asNumber(value: unknown): number {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
}

export function parseHomeCounters(raw: unknown): HomeCounters {
  const root = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    total: asNumber(root.total),
    resolved: asNumber(root.resolved),
    inProgress: asNumber(root.in_progress),
    thisWeek: asNumber(root.this_week),
    open: asNumber(root.open),
  };
}

/** Pins are anonymous and rounded to about 100 m, so no exact home is shown. */
export function roundCoordinate(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function isUrgentPin(params: {
  status: Status;
  priority_score: number;
  severity: Severity | null;
}): boolean {
  if (params.status === "resolved" || params.status === "rejected") return false;
  if (params.priority_score >= 60) return true;
  return params.severity === "high" || params.severity === "critical";
}

/** Single whitelist for a public pin: no id, title, photo, user or address. */
export function toHomePin(row: Record<string, unknown>): HomePin {
  const status = row.status as Status;
  const severity = (row.severity as Severity | null) ?? null;
  const priority = asNumber(row.priority_score);
  return {
    latitude: roundCoordinate(asNumber(row.latitude)),
    longitude: roundCoordinate(asNumber(row.longitude)),
    category: row.category as Category,
    status,
    urgent: isUrgentPin({ status, priority_score: priority, severity }),
  };
}

export async function getHomeFeed(): Promise<HomeFeed> {
  const admin = getSupabaseAdmin();

  const [statsResult, pinsResult, topResult] = await Promise.all([
    admin.rpc("public_complaint_stats"),
    admin
      .from("complaints")
      .select("category, status, severity, priority_score, latitude, longitude")
      .neq("status", "rejected")
      .order("created_at", { ascending: false })
      .limit(HOME_PIN_LIMIT),
    admin
      .from("complaints")
      .select(
        "category, status, severity, priority_score, supporters_count, created_at, priority_breakdown",
      )
      .in("status", ["submitted", "under_review", "in_progress"])
      .order("priority_score", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (statsResult.error) {
    logger.error("public_complaint_stats failed", { message: statsResult.error.message });
    throw new AppError("INTERNAL_ERROR", "Could not load the public counters");
  }
  if (pinsResult.error) {
    logger.error("home pins failed", { message: pinsResult.error.message });
    throw new AppError("INTERNAL_ERROR", "Could not load the public map");
  }

  const pins = ((pinsResult.data ?? []) as Array<Record<string, unknown>>).map(toHomePin);

  const topRow = topResult.data as Record<string, unknown> | null;
  const topReport: HomeTopReport | null = topRow
    ? {
        category: topRow.category as Category,
        status: topRow.status as Status,
        severity: (topRow.severity as Severity | null) ?? null,
        priority_score: asNumber(topRow.priority_score),
        supporters_count: asNumber(topRow.supporters_count),
        created_at: String(topRow.created_at),
        reasons: priorityReasons(
          (topRow.priority_breakdown as Parameters<typeof priorityReasons>[0]) ?? null,
        ).slice(0, 3),
      }
    : null;

  return { counters: parseHomeCounters(statsResult.data), pins, topReport };
}
