import type { ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { AnimatedCounter } from "@/components/common/animated-counter";
import { Sparkline } from "./sparkline";
import { deltaPercent } from "@/lib/dashboard";
import { cn } from "@/lib/utils";

const TONES = {
  blue: { icon: "bg-[#e7eefe] text-[#315fea]", line: "#315fea" },
  green: { icon: "bg-[var(--success-tint)] text-[var(--success-text)]", line: "#27ae83" },
  orange: { icon: "bg-[var(--warning-tint)] text-[var(--warning-text)]", line: "#f2aa45" },
  indigo: { icon: "bg-[#eceffd] text-[#4b5fd6]", line: "#7789f5" },
} as const;

export function DashboardStatCard({
  label,
  value,
  previous,
  daily,
  icon,
  tone,
}: {
  label: string;
  value: number;
  previous: number;
  daily: Array<{ date: string; count: number }>;
  icon: ReactNode;
  tone: keyof typeof TONES;
}) {
  const delta = deltaPercent(value, previous);
  const colours = TONES[tone];

  return (
    <article className="card-surface card-lift flex flex-col gap-3 p-5">
      <div className="flex items-start justify-between gap-2">
        <span className={cn("grid h-11 w-11 place-items-center rounded-full", colours.icon)}>
          {icon}
        </span>
        <Sparkline values={daily.map((point) => point.count)} colour={colours.line} />
      </div>
      <p className="font-heading text-3xl font-bold text-[var(--sidebar)]">
        <AnimatedCounter value={value} />
      </p>
      <p className="text-sm font-semibold text-[var(--muted-on-white)]">{label}</p>
      {delta === null ? (
        <p className="text-xs text-[var(--muted-on-white)]">No earlier data to compare</p>
      ) : (
        <p
          className={cn(
            "flex items-center gap-1 text-xs font-semibold",
            delta >= 0 ? "text-[var(--success-text)]" : "text-[var(--error-text)]",
          )}
        >
          {delta >= 0 ? (
            <ArrowUpRight className="h-4 w-4" aria-hidden />
          ) : (
            <ArrowDownRight className="h-4 w-4" aria-hidden />
          )}
          {Math.abs(delta)}% vs the period before
        </p>
      )}
    </article>
  );
}
