import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-dashed border-border/80 bg-subtle/30 px-6 py-10 text-center transition-colors",
        className
      )}
    >
      <div className="mb-3.5 flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-surface text-emerald shadow-2xs">
        <Icon className="h-5 w-5" />
      </div>
      <p className="text-sm font-semibold tracking-tight text-primary">{title}</p>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-secondary">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
