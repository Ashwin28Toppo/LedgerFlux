"use client";

import { Badge } from "@/components/ui/badge";

type StatusValue =
  | "SCHEDULED"
  | "PROCESSING"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED"
  | "ACTIVE";

const STATUS_VARIANTS: Record<
  StatusValue,
  "success" | "warning" | "error" | "info" | "neutral"
> = {
  SCHEDULED: "warning",
  PROCESSING: "info",
  ACTIVE: "success",
  COMPLETED: "success",
  FAILED: "error",
  CANCELLED: "neutral",
};

export function PaymentStatusBadge({ status }: { status: StatusValue }) {
  return (
    <Badge variant={STATUS_VARIANTS[status] ?? "neutral"}>{status}</Badge>
  );
}
