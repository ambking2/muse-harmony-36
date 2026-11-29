import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { GlassButton } from "@/components/liquid-glass";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow hover:bg-primary/90",
        destructive: "bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90",
        outline: "border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground",
        secondary: "bg-secondary text-secondary-foreground shadow-sm hover:bg-secondary/80",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-10 rounded-md px-8",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, children, ...props }, ref) => {
    const classes = cn("muis-glisse-button", buttonVariants({ variant, size, className }), size === "icon" && "px-0");
    const material = variant === "default" || variant === "destructive" || variant === "secondary"
      ? "tinted"
      : "clear";
    const glassSize = size === "sm" ? "sm" : size === "lg" ? "lg" : "md";
    return (
      <GlassButton
        ref={ref}
        asChild={asChild}
        material={material}
        size={glassSize}
        className={classes}
        {...props}
      >
        {children}
      </GlassButton>
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
