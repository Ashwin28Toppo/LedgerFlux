"use client";

import { Badge } from "@/components/ui/badge";

export type LedgerStatusValue =
  | "ACTIVE"
  | "FROZEN"
  | "CLOSED"
  | "SCHEDULED"
  | "PROCESSING"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED"
  | "DISABLED";

const STATUS_VARIANTS: Record<
  string,
  "success" | "warning" | "error" | "info" | "neutral"
> = {
  ACTIVE: "success",
  COMPLETED: "success",
  SCHEDULED: "warning",
  FROZEN: "warning",
  PROCESSING: "info",
  SKIPPED: "neutral",
  FAILED: "error",
  CLOSED: "error",
  DISABLED: "error",
  CANCELLED: "neutral",
};

export function StatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const variant = STATUS_VARIANTS[status.toUpperCase()] ?? "neutral";
  return (
    <Badge variant={variant} className={className}>
      {status}
    </Badge>
  );
}
