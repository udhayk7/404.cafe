import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-diner-burgundy-600 text-diner-cream-50",
        secondary:
          "border-transparent bg-diner-cream-200 text-diner-espresso-800",
        destructive:
          "border-transparent bg-destructive text-destructive-foreground",
        outline:
          "border border-diner-cream-300 text-diner-espresso-700 bg-white",
        veg:
          "border-green-600/30 bg-green-50 text-green-700",
        nonveg:
          "border-red-600/30 bg-red-50 text-red-700",
        mustard:
          "border-transparent bg-diner-mustard-500 text-white",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };

