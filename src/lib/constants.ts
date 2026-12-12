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

/** Everyday words, not database values. */
export const CATEGORY_LABELS: Record<Category, string> = {
  roads_potholes: "Potholes",
  garbage_sanitation: "Garbage",
  streetlights: "Streetlights",
  waterlogging_drainage: "Waterlogging",
  public_infrastructure: "Public infrastructure",
  water_supply: "Water supply",
  other: "Other",
};

export const CATEGORY_DESCRIPTIONS: Record<Category, string> = {
  roads_potholes: "Potholes, broken road, damaged footpath",
  garbage_sanitation: "Garbage pile, open bin, dirty street",
  streetlights: "Light not working, broken pole",
  waterlogging_drainage: "Standing water, blocked drain",
  public_infrastructure: "Broken bench, wall, sign or park",
  water_supply: "No water, leak or dirty water",
  other: "Something else that needs a fix",
};

/** Reported, Under review, Being fixed, Fixed, Closed. */
export const STATUS_LABELS: Record<Status, string> = {
  submitted: "Reported",
  under_review: "Under review",
  in_progress: "Being fixed",
  resolved: "Fixed",
  rejected: "Closed",
};

export const SEVERITY_LABELS: Record<Severity, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  critical: "Critical",
};

export const STATUS_BADGE_CLASS: Record<Status, string> = {
  submitted: "bg-[var(--soft-fill)] text-[var(--slate)] border-[var(--border-strong)]",
  under_review: "bg-[var(--soft-fill)] text-[var(--slate)] border-[var(--border-strong)]",
  in_progress: "bg-[#FDF0D5] text-[var(--status-fixing)] border-[#E9C98B]",
  resolved: "bg-[#E3F4E9] text-[var(--status-fixed)] border-[#A9D8BB]",
  rejected: "bg-white text-[var(--muted-text)] border-[var(--border-soft)]",
};

export const SEVERITY_BADGE_CLASS: Record<Severity, string> = {
  low: "bg-[var(--soft-fill)] text-[var(--body-text)] border-[var(--border-strong)]",
  medium: "bg-[#FDF0D5] text-[var(--status-fixing)] border-[#E9C98B]",
  high: "bg-[#FBE3DF] text-[var(--status-urgent)] border-[#E7B3AA]",
  critical: "bg-[var(--status-urgent)] text-white border-[var(--status-urgent)]",
};

/** Category tags. Text is always navy. */
export const CATEGORY_TAG_CLASS: Record<Category, string> = {
  roads_potholes: "bg-[var(--tag-potholes)] text-[var(--navy)]",
  garbage_sanitation: "bg-[var(--tag-garbage)] text-[var(--navy)]",
  streetlights: "bg-[var(--tag-streetlights)] text-[var(--navy)]",
  waterlogging_drainage: "bg-[var(--tag-water)] text-[var(--navy)]",
  water_supply: "bg-[var(--tag-water)] text-[var(--navy)]",
  public_infrastructure: "bg-[var(--soft-fill)] text-[var(--navy)]",
  other: "bg-[var(--soft-fill)] text-[var(--navy)]",
};

/** Chart colours, from the same tokens. */
export const CATEGORY_COLOR: Record<Category, string> = {
  roads_potholes: "#C2410C",
  garbage_sanitation: "#3D6B55",
  streetlights: "#6B4FA8",
  waterlogging_drainage: "#2E6F9E",
  public_infrastructure: "#55657B",
  water_supply: "#1F7A8C",
  other: "#8496AB",
};

export const STATUS_COLOR: Record<Status, string> = {
  submitted: "#3F5169",
  under_review: "#55657B",
  in_progress: "#8A5A00",
  resolved: "#166534",
  rejected: "#8496AB",
};

/** Map pins on the navy map. */
export const PIN_URGENT = "#FF6B5E";
export const PIN_OPEN = "#FFC247";
export const PIN_FIXED = "#4FD99A";

/** Allowed status transitions. Enforced on the server. */
export const STATUS_TRANSITIONS: Record<Status, Status[]> = {
  submitted: ["under_review", "in_progress", "resolved", "rejected"],
  under_review: ["in_progress", "resolved", "rejected"],
  in_progress: ["under_review", "resolved", "rejected"],
  resolved: ["in_progress"],
  rejected: ["under_review"],
};

/** Steps shown by the progress tracker (Rejected is separate). */
export const PROGRESS_STEPS = [
  { status: "submitted" as Status, label: "Reported" },
  { status: "under_review" as Status, label: "Under review" },
  { status: "in_progress" as Status, label: "Being fixed" },
  { status: "resolved" as Status, label: "Fixed" },
];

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

/** Server accepts files up to 4 MB; the browser shrinks photos to about 2 MB. */
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
export const CLIENT_IMAGE_TARGET_BYTES = 2 * 1024 * 1024;
export const CLIENT_IMAGE_MAX_EDGE = 1600;
export const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
] as const;

export const PHOTO_FORMAT_MESSAGE =
  "This photo format isn't supported. Please choose a JPG or PNG.";
export const PHOTO_TOO_LARGE_MESSAGE = "That photo is too large. Please choose one under 4 MB.";

export const REPORT_RATE_LIMIT_PER_HOUR = 10;
export const AI_RATE_LIMIT_PER_COMPLAINT_SECONDS = 60;
export const AI_RATE_LIMIT_PER_USER_HOUR = 20;
export const AI_PREFILL_RATE_LIMIT_PER_HOUR = 10;
export const AI_RESOLUTION_RATE_LIMIT_PER_HOUR = 10;
export const SUPPORT_RATE_LIMIT_PER_HOUR = 60;
export const SUPPORTER_POINTS = 3;
export const SUPPORTER_MAX_POINTS = 15;

export const DEFAULT_MAP_CENTER: [number, number] = [78.9629, 20.5937];
export const DEFAULT_MAP_ZOOM = 4.2;
export const HOME_PIN_LIMIT = 500;
export const HOME_REVALIDATE_SECONDS = 60;

/** MapTiler style names. The API key is added by mapStyleUrl(). */
export const MAP_STYLES = [
  { id: "streets", label: "Streets", style: "streets-v2" },
  { id: "satellite", label: "Satellite", style: "hybrid" },
  { id: "terrain", label: "Terrain", style: "outdoor-v2" },
] as const;

export const NIGHT_MAP_STYLE = { id: "night", label: "Night", style: "streets-v2-dark" } as const;

export type MapStyleId = (typeof MAP_STYLES)[number]["id"] | "night";

export function pinColor(status: Status, urgent: boolean): string {
  if (status === "resolved") return PIN_FIXED;
  if (urgent) return PIN_URGENT;
  return PIN_OPEN;
}

export function isUrgentReport(params: {
  status: Status;
  priority_score: number;
  severity: Severity | null;
}): boolean {
  if (params.status === "resolved" || params.status === "rejected") return false;
  return (
    params.priority_score >= HIGH_PRIORITY_THRESHOLD ||
    params.severity === "high" ||
    params.severity === "critical"
  );
}
