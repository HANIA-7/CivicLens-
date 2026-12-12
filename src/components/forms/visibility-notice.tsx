import { Eye } from "lucide-react";

/** Shown on the photo and place steps of the report wizard. */
export function VisibilityNotice() {
  return (
    <div
      role="note"
      className="flex items-start gap-2 rounded-2xl border border-[var(--border-strong)] bg-[var(--soft-fill)] px-4 py-3 text-sm text-[var(--muted-on-tint)]"
    >
      <Eye className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]" aria-hidden />
      <p>
        Your photo, description and location will be visible to other signed-in CivicLens users.
        Please avoid faces, number plates and your house number.
      </p>
    </div>
  );
}
