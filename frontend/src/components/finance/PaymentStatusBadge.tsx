"use client";

import { StatusBadge } from "@/components/finance/StatusBadge";

type StatusValue =
  | "SCHEDULED"
  | "PROCESSING"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED"
  | "ACTIVE";

export function PaymentStatusBadge({ status }: { status: StatusValue }) {
  return <StatusBadge status={status} />;
}
