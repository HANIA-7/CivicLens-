import {
  CATEGORY_LABELS,
  SEVERITY_BADGE_CLASS,
  SEVERITY_LABELS,
  STATUS_BADGE_CLASS,
  STATUS_LABELS,
} from "@/lib/constants";
import type { Category, Severity, Status } from "@/types";
import { cn } from "@/lib/utils";

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        STATUS_BADGE_CLASS[status],
      )}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}

export function SeverityBadge({ severity }: { severity: Severity | null }) {
  if (!severity) {
    return (
      <span className="inline-flex items-center rounded-full border border-dashed border-[var(--pale-mist)] px-2.5 py-0.5 text-xs font-medium text-[var(--muted-text)]">
        Not rated
      </span>
    );
  }
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        SEVERITY_BADGE_CLASS[severity],
      )}
    >
      {SEVERITY_LABELS[severity]}
    </span>
  );
}

export function CategoryLabel({ category }: { category: Category }) {
  return <span className="text-xs font-medium text-[var(--muted-text)]">{CATEGORY_LABELS[category]}</span>;
}
