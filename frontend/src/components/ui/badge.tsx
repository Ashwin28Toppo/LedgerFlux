import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium tracking-wide",
  {
    variants: {
      variant: {
        neutral: "border-border bg-subtle text-secondary",
        success: "border-emerald/25 bg-emerald-soft text-emerald",
        warning: "border-[#d97706]/25 bg-[#fef3c7] text-[#b45309] dark:bg-[#d97706]/15 dark:text-[#fbbf24]",
        error: "border-[#dc2626]/25 bg-[#fee2e2] text-[#b91c1c] dark:bg-[#dc2626]/15 dark:text-[#f87171]",
        info: "border-[#2563eb]/25 bg-[#eff6ff] text-[#1d4ed8] dark:bg-[#3b82f6]/15 dark:text-[#60a5fa]",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
