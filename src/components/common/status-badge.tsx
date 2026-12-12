import {
  CircleCheck,
  CircleSlash,
  Flame,
  Inbox,
  Search,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import {
  CATEGORY_LABELS,
  CATEGORY_TAG_CLASS,
  SEVERITY_BADGE_CLASS,
  SEVERITY_LABELS,
  STATUS_BADGE_CLASS,
  STATUS_LABELS,
  isUrgentReport,
} from "@/lib/constants";
import type { Category, Severity, Status } from "@/types";
import { cn } from "@/lib/utils";

const STATUS_ICON: Record<Status, LucideIcon> = {
  submitted: Inbox,
  under_review: Search,
  in_progress: Wrench,
  resolved: CircleCheck,
  rejected: CircleSlash,
};

/** Always a word plus an icon, never colour alone. */
export function StatusBadge({ status, className }: { status: Status; className?: string }) {
  const Icon = STATUS_ICON[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold",
        STATUS_BADGE_CLASS[status],
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {STATUS_LABELS[status]}
    </span>
  );
}

export function SeverityBadge({ severity }: { severity: Severity | null }) {
  if (!severity) {
    return (
      <span className="inline-flex items-center rounded-full border border-dashed border-[var(--border-strong)] px-3 py-1 text-xs font-medium text-[var(--muted-text)]">
        Not rated
      </span>
    );
  }
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold",
        SEVERITY_BADGE_CLASS[severity],
      )}
    >
      {SEVERITY_LABELS[severity]}
    </span>
  );
}

export function UrgentBadge({
  status,
  priorityScore,
  severity,
}: {
  status: Status;
  priorityScore: number;
  severity: Severity | null;
}) {
  if (!isUrgentReport({ status, priority_score: priorityScore, severity })) return null;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--status-urgent)] px-3 py-1 text-xs font-bold text-white">
      <Flame className="h-3.5 w-3.5" aria-hidden />
      Urgent
    </span>
  );
}

export function CategoryTag({ category, className }: { category: Category; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold",
        CATEGORY_TAG_CLASS[category],
        className,
      )}
    >
      {CATEGORY_LABELS[category]}
    </span>
  );
}

export function CategoryLabel({ category }: { category: Category }) {
  return <span className="text-xs font-medium text-[var(--muted-text)]">{CATEGORY_LABELS[category]}</span>;
}
