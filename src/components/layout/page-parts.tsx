import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  description,
  action,
  eyebrow,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  eyebrow?: string;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--muted-text)]">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="font-heading text-2xl font-bold sm:text-3xl">{title}</h1>
        {description ? (
          <p className="mt-1 max-w-2xl text-base text-[var(--muted-text)]">{description}</p>
        ) : null}
      </div>
      {action ? <div className="flex shrink-0 flex-wrap gap-2">{action}</div> : null}
    </div>
  );
}

export function StatCard({
  label,
  value,
  icon,
  tone = "default",
  hint,
}: {
  label: string;
  value: number | string;
  icon?: ReactNode;
  tone?: "default" | "urgent" | "fixed" | "fixing";
  hint?: string;
}) {
  const toneClass =
    tone === "urgent"
      ? "text-[var(--status-urgent)]"
      : tone === "fixed"
        ? "text-[var(--status-fixed)]"
        : tone === "fixing"
          ? "text-[var(--status-fixing)]"
          : "text-[var(--navy)]";

  return (
    <div className="rounded-[20px] border border-[var(--border-strong)] bg-white p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-wide text-[var(--muted-text)]">{label}</p>
        {icon ? <span className={cn("text-[var(--slate)]", toneClass)}>{icon}</span> : null}
      </div>
      <p className={cn("mt-2 font-heading text-3xl font-bold tabular-nums", toneClass)}>{value}</p>
      {hint ? <p className="mt-1 text-xs text-[var(--muted-text)]">{hint}</p> : null}
    </div>
  );
}

export function SectionTitle({
  title,
  action,
  description,
}: {
  title: string;
  action?: ReactNode;
  description?: string;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-2">
      <div>
        <h2 className="font-heading text-lg font-bold text-[var(--navy)]">{title}</h2>
        {description ? <p className="text-sm text-[var(--muted-text)]">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function Notice({
  children,
  tone = "info",
}: {
  children: ReactNode;
  tone?: "info" | "warning" | "success" | "danger";
}) {
  const classes = {
    info: "border-[var(--border-strong)] bg-[var(--page)] text-[var(--body-text)]",
    warning: "border-[#E9C98B] bg-[#FDF0D5] text-[var(--status-fixing)]",
    success: "border-[#A9D8BB] bg-[#E3F4E9] text-[var(--status-fixed)]",
    danger: "border-[#E7B3AA] bg-[#FBE3DF] text-[var(--status-urgent)]",
  } as const;

  return (
    <div
      role={tone === "danger" || tone === "warning" ? "alert" : "status"}
      className={cn("rounded-2xl border px-4 py-3 text-sm font-medium", classes[tone])}
    >
      {children}
    </div>
  );
}
