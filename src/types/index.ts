export type Role = "citizen" | "admin";
export type Category =
  | "roads_potholes"
  | "garbage_sanitation"
  | "streetlights"
  | "waterlogging_drainage"
  | "public_infrastructure"
  | "water_supply"
  | "other";
export type Status = "submitted" | "under_review" | "in_progress" | "resolved" | "rejected";
export type Severity = "low" | "medium" | "high" | "critical";
export type SeveritySource = "ai_suggested" | "admin_verified";
export type PrioritySource = "system" | "admin";

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  role: Role;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

/** Complaint as returned to its owner (or an admin). */
export interface Complaint {
  id: string;
  user_id: string;
  title: string;
  description: string;
  category: Category;
  image_path: string;
  latitude: number;
  longitude: number;
  address_text: string | null;
  severity: Severity | null;
  severity_source: SeveritySource | null;
  priority_score: number;
  priority_breakdown: PriorityBreakdown | null;
  priority_source: PrioritySource;
  priority_updated_by: string | null;
  priority_updated_at: string | null;
  status: Status;
  created_at: string;
  updated_at: string;
  image_url?: string | null;
  reporter_name?: string | null;
}

/** Public field subset used by map endpoints. */
export interface PublicComplaint {
  id: string;
  title: string;
  category: Category;
  status: Status;
  severity: Severity | null;
  latitude: number;
  longitude: number;
  created_at: string;
  distance_m?: number;
  is_owner?: boolean;
}

export interface PriorityBreakdown {
  severity: number;
  nearbySimilar: number;
  recency: number;
  categoryRisk: number;
  total: number;
  severityValue: Severity | null;
  nearbySimilarReports: number;
  ageDays: number | null;
  category: Category;
  capped: boolean;
}

export interface AiAnalysis {
  id: string;
  complaint_id: string;
  predicted_category: Category | null;
  summary: string | null;
  evidence_description: string | null;
  inferred_notes: Record<string, unknown> | null;
  suggested_severity: Severity | null;
  severity_reason: string | null;
  confidence_score: number | null;
  verify_notes: Record<string, unknown> | null;
  ai_model: string | null;
  analysis_status: "pending" | "completed" | "failed" | "skipped";
  error_message: string | null;
  created_at: string;
}

export interface HistoryEntry {
  id: string;
  complaint_id: string;
  changed_by: string | null;
  old_status: Status | null;
  new_status: Status;
  remarks: string | null;
  created_at: string;
}

export interface DuplicateCandidate {
  similar_complaint_id: string;
  title: string;
  category: Category;
  status: Status;
  distance_m: number;
  similarity_score: number;
  match_reason: string;
  created_at: string;
}

export interface Hotspot {
  cluster_id: number;
  latitude: number;
  longitude: number;
  report_count: number;
  latest_report: string;
  max_severity: string | null;
  avg_severity_rank: number | null;
  category_counts: Record<string, number>;
}

export interface Paged<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface ApiSuccess<T> {
  data: T;
  meta?: Record<string, unknown>;
}

export interface ApiError {
  error: { code: string; message: string; details?: unknown };
}

export type ApiResult<T> = ApiSuccess<T> | ApiError;
