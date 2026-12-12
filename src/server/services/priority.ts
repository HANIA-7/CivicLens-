import type { Category, PriorityBreakdown, Severity } from "@/types";
import { SUPPORTER_MAX_POINTS, SUPPORTER_POINTS } from "@/lib/constants";

export const SEVERITY_POINTS: Record<Severity, number> = {
  low: 10,
  medium: 25,
  high: 40,
  critical: 50,
};

export const CATEGORY_RISK: Record<Category, number> = {
  roads_potholes: 10,
  water_supply: 10,
  waterlogging_drainage: 10,
  streetlights: 7,
  public_infrastructure: 7,
  garbage_sanitation: 5,
  other: 3,
};

export const NEARBY_POINTS_PER_REPORT = 5;
export const NEARBY_MAX_POINTS = 20;
export const RECENCY_MAX_POINTS = 10;
export const RECENCY_WINDOW_DAYS = 7;
export const HIGH_PRIORITY_THRESHOLD = 60;

export interface PriorityInput {
  severity: Severity | null;
  nearbySimilarReports?: number;
  supporters?: number;
  createdAt: string | Date;
  category: Category;
  now?: Date;
}

/** Pure priority score. Deterministic for a given input. */
export function computePriority(input: PriorityInput): PriorityBreakdown {
  const now = input.now ?? new Date();
  const created = typeof input.createdAt === "string" ? new Date(input.createdAt) : input.createdAt;
  const ageMs = Number.isNaN(created.getTime()) ? 0 : Math.max(0, now.getTime() - created.getTime());
  const ageDays = ageMs / 86_400_000;

  const severityPoints = input.severity ? SEVERITY_POINTS[input.severity] : 0;

  const nearby = Math.max(0, Math.floor(input.nearbySimilarReports ?? 0));
  const nearbyPoints = Math.min(nearby * NEARBY_POINTS_PER_REPORT, NEARBY_MAX_POINTS);

  const supporters = Math.max(0, Math.floor(input.supporters ?? 0));
  const supporterPoints = Math.min(supporters * SUPPORTER_POINTS, SUPPORTER_MAX_POINTS);

  // Full points when brand new, fading linearly to 0 over 7 days.
  const recencyPoints =
    ageDays >= RECENCY_WINDOW_DAYS
      ? 0
      : Math.round(((RECENCY_WINDOW_DAYS - ageDays) / RECENCY_WINDOW_DAYS) * RECENCY_MAX_POINTS * 100) /
        100;

  const categoryRisk = CATEGORY_RISK[input.category] ?? CATEGORY_RISK.other;

  const rawTotal = severityPoints + nearbyPoints + supporterPoints + recencyPoints + categoryRisk;
  const total = Math.min(100, Math.round(rawTotal * 100) / 100);

  return {
    severity: severityPoints,
    nearbySimilar: nearbyPoints,
    supporters: supporterPoints,
    recency: Math.round(recencyPoints * 100) / 100,
    categoryRisk,
    total,
    severityValue: input.severity,
    nearbySimilarReports: nearby,
    supportersCount: supporters,
    ageDays: Math.round(ageDays * 10) / 10,
    category: input.category,
    capped: rawTotal > 100,
  };
}

export function isHighPriority(score: number): boolean {
  return score >= HIGH_PRIORITY_THRESHOLD;
}

/** Orders severities from most to least urgent. */
export const SEVERITY_RANK: Record<Severity, number> = {
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
};
