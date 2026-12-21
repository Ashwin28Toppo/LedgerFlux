import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: React.ReactNode;
  sublabel?: string;
  icon?: LucideIcon;
  tone?: "default" | "positive" | "negative";
  className?: string;
}

export function StatCard({
  label,
  value,
  sublabel,
  icon: Icon,
  tone = "default",
  className,
}: StatCardProps) {
  return (
    <Card
      className={cn(
        "transition-all duration-150 hover:border-border-strong hover:shadow-[var(--shadow-elevated)]",
        className
      )}
    >
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-secondary">
              {label}
            </p>
            <div
              className={cn(
                "mt-1.5 text-xl font-semibold tracking-tight tabular-nums",
                tone === "positive" && "text-emerald",
                tone === "negative" && "text-[#dc2626] dark:text-[#f87171]",
                tone === "default" && "text-primary"
              )}
            >
              {value}
            </div>
            {sublabel && (
              <p className="mt-1 text-[11px] text-secondary">{sublabel}</p>
            )}
          </div>
          {Icon && (
            <div
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-subtle/60 transition-colors",
                tone === "positive" &&
                  "border-emerald/25 bg-emerald-soft text-emerald",
                tone === "negative" &&
                  "border-[#dc2626]/20 bg-[#fee2e2]/60 text-[#dc2626] dark:bg-[#dc2626]/10 dark:text-[#f87171]",
                tone === "default" && "text-secondary"
              )}
            >
              <Icon className="h-4 w-4" />
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
