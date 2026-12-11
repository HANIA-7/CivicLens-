export const CATEGORIES = [
  "roads_potholes",
  "garbage_sanitation",
  "streetlights",
  "waterlogging_drainage",
  "public_infrastructure",
  "water_supply",
  "other",
] as const;

export type Category = (typeof CATEGORIES)[number];

export const STATUSES = [
  "submitted",
  "under_review",
  "in_progress",
  "resolved",
  "rejected",
] as const;

export type Status = (typeof STATUSES)[number];

export const SEVERITIES = ["low", "medium", "high", "critical"] as const;
export type Severity = (typeof SEVERITIES)[number];

export const ROLES = ["citizen", "admin"] as const;
export type Role = (typeof ROLES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  roads_potholes: "Roads & potholes",
  garbage_sanitation: "Garbage & sanitation",
  streetlights: "Streetlights",
  waterlogging_drainage: "Waterlogging & drainage",
  public_infrastructure: "Public infrastructure",
  water_supply: "Water supply",
  other: "Other",
};

export const STATUS_LABELS: Record<Status, string> = {
  submitted: "Submitted",
  under_review: "Under review",
  in_progress: "In progress",
  resolved: "Resolved",
  rejected: "Rejected",
};

export const SEVERITY_LABELS: Record<Severity, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  critical: "Critical",
};

export const STATUS_BADGE_CLASS: Record<Status, string> = {
  submitted: "bg-[var(--pale-mist)] text-[var(--slate-ink)] border-[var(--slate-blue)]/40",
  under_review: "bg-[var(--mist-blue)]/30 text-[var(--slate-ink)] border-[var(--slate-blue)]/40",
  in_progress: "bg-[var(--slate-blue)]/20 text-[var(--slate-ink)] border-[var(--slate-blue)]/50",
  resolved: "bg-[var(--success)]/12 text-[var(--success)] border-[var(--success)]/40",
  rejected: "bg-[var(--critical)]/10 text-[var(--critical)] border-[var(--critical)]/40",
};

export const SEVERITY_BADGE_CLASS: Record<Severity, string> = {
  low: "bg-[var(--severity-low)]/12 text-[var(--severity-low)] border-[var(--severity-low)]/40",
  medium: "bg-[var(--severity-medium)]/12 text-[var(--severity-medium)] border-[var(--severity-medium)]/40",
  high: "bg-[var(--severity-high)]/12 text-[var(--severity-high)] border-[var(--severity-high)]/40",
  critical: "bg-[var(--critical)]/12 text-[var(--critical)] border-[var(--critical)]/40",
};

export const CATEGORY_COLOR: Record<Category, string> = {
  roads_potholes: "#1F3450",
  garbage_sanitation: "#3D6B55",
  streetlights: "#8A6420",
  waterlogging_drainage: "#607794",
  public_infrastructure: "#9DB0C5",
  water_supply: "#A64B3C",
  other: "#55657B",
};

/** Allowed status transitions. Enforced on the server. */
export const STATUS_TRANSITIONS: Record<Status, Status[]> = {
  submitted: ["under_review", "rejected"],
  under_review: ["in_progress", "resolved", "rejected"],
  in_progress: ["under_review", "resolved", "rejected"],
  resolved: ["in_progress"],
  rejected: ["under_review"],
};

export const HIGH_PRIORITY_THRESHOLD = 60;
export const MAX_PAGE_SIZE = 50;
export const DEFAULT_PAGE_SIZE = 10;
export const NEARBY_RADIUS_M = 150;
export const DUPLICATE_RADIUS_M = 150;
export const DUPLICATE_WINDOW_DAYS = 60;
export const DUPLICATE_MIN_SCORE = 0.4;
export const HOTSPOT_RADIUS_M = 300;
export const HOTSPOT_DAYS = 90;
export const HOTSPOT_MIN_REPORTS = 3;
export const SIGNED_URL_TTL_SECONDS = 3600;
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const REPORT_RATE_LIMIT_PER_HOUR = 10;
export const AI_RATE_LIMIT_PER_COMPLAINT_SECONDS = 60;
export const AI_RATE_LIMIT_PER_USER_HOUR = 20;
export const DEFAULT_MAP_CENTER: [number, number] = [78.9629, 20.5937];
export const DEFAULT_MAP_ZOOM = 4.2;
