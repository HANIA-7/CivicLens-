export type {
  AiAnalysis,
  Category,
  Complaint,
  DuplicateCandidate,
  HistoryEntry,
  Hotspot,
  Paged,
  PriorityBreakdown,
  Profile,
  PublicComplaint,
  Role,
  Severity,
  SeveritySource,
  Status,
} from "@/types";

/** Minimal shape needed for ownership checks. */
export interface SessionUserLike {
  id: string;
  role: "citizen" | "admin";
}
