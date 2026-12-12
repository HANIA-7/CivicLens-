import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      ref={ref}
      className={cn(
        "flex h-14 w-full rounded-2xl border-2 border-[var(--border-strong)] bg-white px-4 text-base text-[var(--body-text)] placeholder:text-[var(--muted-text)]/80 focus-visible:border-[var(--navy)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--navy)]/15 disabled:cursor-not-allowed disabled:opacity-60",
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "flex min-h-28 w-full rounded-2xl border-2 border-[var(--border-strong)] bg-white px-4 py-3 text-base text-[var(--body-text)] placeholder:text-[var(--muted-text)]/80 focus-visible:border-[var(--navy)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--navy)]/15 disabled:cursor-not-allowed disabled:opacity-60",
      className,
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      "flex h-14 w-full appearance-none rounded-2xl border-2 border-[var(--border-strong)] bg-white px-4 pr-10 text-base text-[var(--body-text)] focus-visible:border-[var(--navy)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--navy)]/15",
      "bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%2355657B%22 stroke-width=%222%22><path d=%22M6 9l6 6 6-6%22/></svg>')] bg-[length:18px] bg-[right_1rem_center] bg-no-repeat",
      className,
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = "Select";

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn("text-sm font-semibold text-[var(--navy)]", className)}
      {...props}
    />
  );
}

export function FieldError({ children }: { children?: React.ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-sm font-medium text-[var(--status-urgent)]">
      {children}
    </p>
  );
}
