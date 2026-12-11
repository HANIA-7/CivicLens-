import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
  {
    variants: {
      variant: {
        default: "border-[var(--slate-blue)]/40 bg-[var(--pale-mist)] text-[var(--slate-ink)]",
        outline: "border-[var(--slate-blue)]/40 bg-transparent text-[var(--slate-ink)]",
        muted: "border-[var(--pale-mist)] bg-white text-[var(--muted-text)]",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("animate-pulse rounded-xl bg-[var(--pale-mist)]/60", className)}
      {...props}
    />
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[1.25rem] border border-dashed border-[var(--pale-mist)] bg-[var(--cloud)] px-6 py-12 text-center">
      <p className="font-heading text-base font-semibold text-[var(--navy)]">{title}</p>
      {description ? (
        <p className="max-w-sm text-sm text-[var(--muted-text)]">{description}</p>
      ) : null}
      {action}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-3 rounded-[1.25rem] border border-[var(--critical)]/30 bg-[var(--critical)]/5 px-5 py-4"
    >
      <p className="text-sm font-medium text-[var(--critical)]">{message}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-full border border-[var(--critical)]/40 px-4 py-1.5 text-xs font-semibold text-[var(--critical)] hover:bg-[var(--critical)]/10"
        >
          Try again
        </button>
      ) : null}
    </div>
  );
}
