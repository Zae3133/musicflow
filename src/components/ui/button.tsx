"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-all duration-200 disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background [&_svg]:size-4 [&_svg]:shrink-0 active:scale-[0.98]",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-[0_8px_30px_-12px_rgba(124,58,237,0.8)] hover:bg-violet-500 hover:shadow-[0_12px_40px_-12px_rgba(124,58,237,0.9)]",
        secondary:
          "bg-white/[0.06] text-foreground border border-white/10 hover:bg-white/[0.1]",
        outline:
          "border border-white/12 bg-transparent hover:bg-white/[0.05] text-foreground",
        ghost: "hover:bg-white/[0.06] text-muted-foreground hover:text-foreground",
        destructive:
          "bg-destructive/90 text-white hover:bg-destructive",
        success:
          "bg-success text-emerald-950 hover:bg-emerald-400 font-semibold",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-8 px-3 text-xs",
        md: "h-10 px-4",
        lg: "h-12 px-6 text-base rounded-xl",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: { variant: "default", size: "md" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild, children, ...props }, ref) => {
    const classes = cn(buttonVariants({ variant, size, className }));
    if (asChild && React.isValidElement(children)) {
      const child = children as React.ReactElement<{ className?: string }>;
      return React.cloneElement(child, {
        className: cn(classes, child.props.className),
      });
    }
    return <button ref={ref} className={classes} {...props}>{children}</button>;
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
