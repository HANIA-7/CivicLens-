export interface DailyPoint {
  date: string;
  count: number;
}

/**
 * Percentage change against the previous equal period.
 * Returns null when there is no usable previous value, so the UI hides the
 * arrow instead of inventing a change.
 */
export function deltaPercent(value: number, previous: number | null | undefined): number | null {
  if (typeof previous !== "number" || !Number.isFinite(previous) || previous <= 0) return null;
  if (!Number.isFinite(value)) return null;
  return Math.round(((value - previous) / previous) * 100);
}

/** SVG polyline points for a tiny sparkline. Values are normalised to the box. */
export function sparklinePoints(values: number[], width = 100, height = 28): string {
  if (values.length === 0) return "";
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  const step = values.length > 1 ? width / (values.length - 1) : 0;
  return values
    .map((value, index) => {
      const x = Math.round(index * step * 100) / 100;
      const y = Math.round((height - ((value - min) / span) * height) * 100) / 100;
      return `${x},${y}`;
    })
    .join(" ");
}

export const DASHBOARD_PERIODS = [
  { days: 7, label: "Last 7 days" },
  { days: 30, label: "Last 30 days" },
  { days: 90, label: "Last 90 days" },
] as const;

export function parsePeriodDays(value: string | undefined): number {
  const parsed = Number(value);
  return DASHBOARD_PERIODS.some((period) => period.days === parsed) ? parsed : 30;
}
