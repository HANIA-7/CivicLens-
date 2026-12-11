import { STATUS_TRANSITIONS } from "@/lib/constants";
import type { Status } from "@/types";

export function canTransition(from: Status, to: Status): boolean {
  if (from === to) return false;
  return STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}

export function allowedNextStatuses(from: Status): Status[] {
  return STATUS_TRANSITIONS[from] ?? [];
}

export function transitionError(from: Status, to: Status): string {
  const allowed = allowedNextStatuses(from);
  if (allowed.length === 0) return `A report in "${from}" cannot change status`;
  return `Cannot move a report from "${from}" to "${to}". Allowed: ${allowed.join(", ")}`;
}
