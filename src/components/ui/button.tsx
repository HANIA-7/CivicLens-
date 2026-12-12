import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition-colors duration-200 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--navy)] disabled:pointer-events-none disabled:opacity-55 [&_svg]:size-5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-[var(--slate)] text-white hover:bg-[var(--button-hover)] shadow-sm",
        /** The single main action on a page: orange with white text. */
        action: "bg-[var(--orange)] text-white hover:bg-[var(--orange-hover)] shadow-sm",
        secondary: "bg-[var(--soft-fill)] text-[var(--navy)] hover:bg-[var(--border-strong)]",
        outline:
          "border-2 border-[var(--border-strong)] bg-white text-[var(--navy)] hover:border-[var(--slate)] hover:bg-[var(--page)]",
        ghost: "text-[var(--navy)] hover:bg-[var(--soft-fill)]",
        destructive: "bg-[var(--status-urgent)] text-white hover:bg-[#8a241a]",
        link: "text-[var(--navy)] underline underline-offset-4 hover:text-[var(--orange)]",
        onDark: "bg-white text-[var(--navy)] hover:bg-[var(--soft-fill)]",
        onNavy: "bg-white/12 text-white border border-white/35 hover:bg-white/20",
      },
      size: {
        default: "h-12 px-6",
        sm: "h-11 px-4 text-[13px]",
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
