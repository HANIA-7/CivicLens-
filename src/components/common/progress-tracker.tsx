import { Check, CircleSlash } from "lucide-react";
import type { HistoryEntry, Status } from "@/types";
import { PROGRESS_STEPS } from "@/lib/constants";
import { formatDate } from "@/lib/utils";
import { cn } from "@/lib/utils";

const STEP_INDEX: Record<Status, number> = {
  submitted: 0,
  under_review: 1,
  in_progress: 2,
  resolved: 3,
  rejected: 0,
};

/**
 * Submitted -> Under review -> Being fixed -> Fixed.
 * Closed (rejected) is shown as a separate terminal state.
 */
export function ProgressTracker({
  status,
  history = [],
  createdAt,
  compact = false,
}: {
  status: Status;
  history?: HistoryEntry[];
  createdAt?: string;
  compact?: boolean;
}) {
  if (status === "rejected") {
    return (
      <div
        className={cn(
          "flex items-center gap-2 rounded-2xl border border-[var(--border-strong)] bg-[var(--page)] px-4 py-3",
          compact ? "text-sm" : "text-base",
        )}
      >
        <CircleSlash className="h-4 w-4 text-[var(--status-urgent)]" aria-hidden />
        <span className="font-semibold text-[var(--status-urgent)]">Closed</span>
        <span className="text-[var(--muted-text)]">This report was closed, not fixed.</span>
      </div>
    );
  }

  const currentIndex = STEP_INDEX[status];
  const timestamps = new Map<Status, string>();
  if (createdAt) timestamps.set("submitted", createdAt);
  for (const entry of history) {
    if (!timestamps.has(entry.new_status)) timestamps.set(entry.new_status, entry.created_at);
  }

  return (
    <ol
      className={cn("flex w-full items-start", compact ? "gap-1" : "gap-2")}
      aria-label="Report progress"
    >
      {PROGRESS_STEPS.map((step, index) => {
        const done = index < currentIndex;
        const current = index === currentIndex;
        const reached = done || current;
        const when = timestamps.get(step.status);

        return (
          <li key={step.status} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
            <div className="flex w-full items-center">
              <span
                className={cn(
                  "h-1 flex-1 rounded-full",
                  index === 0 ? "opacity-0" : reached ? "bg-[var(--navy)]" : "bg-[var(--soft-fill)]",
                )}
                aria-hidden
              />
              <span
                className={cn(
                  "grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 transition-colors",
                  reached
                    ? "border-[var(--navy)] bg-[var(--navy)] text-white"
                    : "border-[var(--border-strong)] bg-white text-[var(--muted-text)]",
                )}
                aria-current={current ? "step" : undefined}
              >
                {done || (current && step.status === "resolved") ? (
                  <Check className="h-4 w-4" aria-hidden />
                ) : (
                  <span className="text-xs font-bold">{index + 1}</span>
                )}
              </span>
              <span
                className={cn(
                  "h-1 flex-1 rounded-full",
                  index === PROGRESS_STEPS.length - 1
                    ? "opacity-0"
                    : done
                      ? "bg-[var(--navy)]"
                      : "bg-[var(--soft-fill)]",
                )}
                aria-hidden
              />
            </div>
            <span
              className={cn(
                "text-center leading-tight",
                compact ? "text-[11px]" : "text-xs",
                reached ? "font-semibold text-[var(--navy)]" : "text-[var(--muted-text)]",
              )}
            >
              {step.label}
            </span>
            {!compact && when ? (
              <span className="text-center text-[10px] text-[var(--muted-text)]">
                {formatDate(when)}
              </span>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
