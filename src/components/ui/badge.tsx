import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold",
  {
    variants: {
      variant: {
        default: "border-[var(--border-strong)] bg-[var(--soft-fill)] text-[var(--navy)]",
        outline: "border-[var(--border-strong)] bg-white text-[var(--navy)]",
        muted: "border-[var(--border-soft)] bg-white text-[var(--muted-text)]",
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
      aria-hidden
      className={cn("skeleton-shimmer rounded-2xl", className)}
      {...props}
    />
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[20px] border-2 border-dashed border-[var(--border-strong)] bg-white px-6 py-12 text-center">
      {icon ? <div className="text-[var(--slate)]">{icon}</div> : null}
      <p className="font-heading text-lg font-bold text-[var(--navy)]">{title}</p>
      {description ? (
        <p className="max-w-sm text-base text-[var(--muted-text)]">{description}</p>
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
      className="flex flex-col items-start gap-3 rounded-[20px] border border-[#E7B3AA] bg-[#FBE3DF] px-5 py-4"
    >
      <p className="text-base font-semibold text-[var(--status-urgent)]">{message}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="min-h-11 rounded-full border-2 border-[var(--status-urgent)] px-5 py-2 text-sm font-semibold text-[var(--status-urgent)] hover:bg-white"
        >
          Try again
        </button>
      ) : null}
    </div>
  );
}
