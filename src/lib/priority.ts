import type { PriorityBreakdown } from "@/types";
import { SEVERITY_LABELS } from "@/lib/constants";

export interface PriorityReason {
  label: string;
  points: number;
}

/**
 * "Why it ranks high" chips. Only non-zero parts are shown, so the order
 * matches the biggest contributions first.
 */
export function priorityReasons(
  breakdown: PriorityBreakdown | null | undefined,
): PriorityReason[] {
  if (!breakdown) return [];
  const reasons: PriorityReason[] = [];

  if (breakdown.severity > 0) {
    const severity = breakdown.severityValue;
    reasons.push({
      label: `${severity ? SEVERITY_LABELS[severity] : "Rated"} severity +${Math.round(breakdown.severity)}`,
      points: breakdown.severity,
    });
  }

  if (breakdown.nearbySimilar > 0) {
    const count = breakdown.nearbySimilarReports;
    reasons.push({
      label: `${count} open report${count === 1 ? "" : "s"} nearby +${Math.round(breakdown.nearbySimilar)}`,
      points: breakdown.nearbySimilar,
    });
  }

  if (breakdown.supporters > 0) {
    const count = breakdown.supportersCount ?? 0;
    reasons.push({
      label: `${count} ${count === 1 ? "person says" : "people say"} me too +${Math.round(breakdown.supporters)}`,
      points: breakdown.supporters,
    });
  }

  if (breakdown.recency > 0) {
    reasons.push({ label: `Recent +${Math.round(breakdown.recency)}`, points: breakdown.recency });
  }

  if (breakdown.categoryRisk > 0) {
    reasons.push({
      label: `Category risk +${Math.round(breakdown.categoryRisk)}`,
      points: breakdown.categoryRisk,
    });
  }

  return reasons.sort((a, b) => b.points - a.points);
}
