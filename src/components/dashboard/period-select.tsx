"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Loader2 } from "lucide-react";
import { DASHBOARD_PERIODS } from "@/lib/dashboard";

/** Changes the real query, not just the picture. */
export function PeriodSelect({
  days,
  basePath,
  label,
}: {
  days: number;
  basePath: string;
  label: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <label className="flex items-center gap-2 text-sm font-semibold text-[var(--muted-on-white)]">
      <span className="sr-only">{label}</span>
      {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
      <select
        value={days}
        onChange={(event) => {
          const value = event.target.value;
          startTransition(() => router.push(`${basePath}?days=${value}`));
        }}
        className="h-11 rounded-full border border-[var(--border-strong)] bg-white px-3 text-sm font-semibold text-[var(--sidebar)]"
      >
        {DASHBOARD_PERIODS.map((period) => (
          <option key={period.days} value={period.days}>
            {period.label}
          </option>
        ))}
      </select>
    </label>
  );
}
