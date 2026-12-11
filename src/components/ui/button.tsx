import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)] disabled:pointer-events-none disabled:opacity-55 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-[var(--slate-ink)] text-white hover:bg-[var(--button-hover)] shadow-sm",
        secondary:
          "bg-[var(--pale-mist)] text-[var(--navy)] hover:bg-[var(--mist-blue)]",
        outline:
          "border border-[var(--slate-blue)]/50 bg-transparent text-[var(--slate-ink)] hover:bg-[var(--pale-mist)]/50",
        ghost: "text-[var(--slate-ink)] hover:bg-[var(--pale-mist)]/40",
        destructive: "bg-[var(--critical)] text-white hover:bg-[#6b1c27]",
        link: "text-[var(--slate-blue)] underline-offset-4 hover:underline",
        onDark: "bg-white/90 text-[var(--navy)] hover:bg-white",
      },
      size: {
        default: "h-11 px-6",
        sm: "h-9 px-4 text-[13px]",
        lg: "h-13 px-8 text-base",
        icon: "h-10 w-10",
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
