import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition-colors duration-200 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--navy)] disabled:pointer-events-none disabled:opacity-55 [&_svg]:size-5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-[var(--sidebar)] text-white hover:bg-[var(--sidebar-hover)] shadow-sm",
        /** The one main action on a page: deep navy pill with white text. */
        action:
          "bg-[var(--sidebar)] text-white shadow-[0_10px_20px_rgba(23,43,85,0.22)] hover:bg-[var(--sidebar-hover)]",
        secondary:
          "border border-[var(--primary)] bg-white text-[var(--primary)] hover:bg-[var(--soft-fill)]",
        outline:
          "border border-[var(--primary)] bg-white text-[var(--primary)] hover:bg-[var(--soft-fill)]",
        ghost: "text-[var(--sidebar)] hover:bg-[var(--soft-fill)]",
        destructive: "bg-[var(--error)] text-white hover:bg-[var(--error-text)]",
        link: "text-[var(--primary)] underline underline-offset-4 hover:text-[var(--sidebar)]",
        onDark: "bg-white text-[var(--navy)] hover:bg-[var(--soft-fill)]",
        onNavy: "bg-white/12 text-white border border-white/35 hover:bg-white/20",
      },
      size: {
        default: "h-12 px-6",
        sm: "h-12 px-4 text-[14px]",
        lg: "h-14 px-8 text-base",
        icon: "h-12 w-12",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
    );
  },
);
Button.displayName = "Button";

export { buttonVariants };
