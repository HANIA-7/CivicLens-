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
  supporters_count: number;
  created_at: string;
  updated_at: string;
  image_url?: string | null;
  reporter_name?: string | null;
  /** Owner and admins only. Typed by the reporter; never OTP-verified. */
  reporter_phone?: string | null;
  /** Admin lists only: whether a number exists, never the number itself. */
  reporter_phone_provided?: boolean;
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
  priority_score?: number;
  supporters_count?: number;
  distance_m?: number;
  is_owner?: boolean;
  supported?: boolean;
}

export interface PriorityBreakdown {
  severity: number;
  nearbySimilar: number;
  supporters: number;
  recency: number;
  categoryRisk: number;
  total: number;
  severityValue: Severity | null;
  nearbySimilarReports: number;
  supportersCount: number;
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
  complaint_ids: string[];
}

export interface ResolutionCheck {
  id: string;
  complaint_id: string;
  after_image_path: string;
  uploaded_by: string | null;
  same_location: "same" | "different" | "unclear" | null;
  assessment: "likely_resolved" | "partially_resolved" | "still_visible" | "inconclusive" | null;
  reason: string | null;
  confidence: number | null;
  ai_model: string | null;
  ai_status: "completed" | "failed";
  error_message: string | null;
  admin_decision: "confirmed_resolved" | "not_resolved" | null;
  admin_note: string | null;
  decided_by: string | null;
  decided_at: string | null;
  created_at: string;
  after_image_url?: string | null;
}

export interface SupportState {
  supporters: number;
  supported: boolean;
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
