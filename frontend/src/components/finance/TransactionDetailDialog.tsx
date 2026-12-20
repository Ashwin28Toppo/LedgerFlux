"use client";

import { MoneyDisplay } from "@/components/finance/MoneyDisplay";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { TransactionHistoryResponse } from "@/lib/types/api";
import { formatDateTime } from "@/lib/utils";

interface TransactionDetailDialogProps {
  transaction: TransactionHistoryResponse | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TransactionDetailDialog({
  transaction,
  open,
  onOpenChange,
}: TransactionDetailDialogProps) {
  if (!transaction) return null;

  const rows: Array<{ label: string; value: string; mono?: boolean }> = [
    { label: "Transaction ID", value: transaction.transactionId, mono: true },
    { label: "Event ID", value: transaction.eventId, mono: true },
    { label: "Event Type", value: transaction.eventType },
    {
      label: "Source Wallet",
      value: transaction.sourceWalletId ?? "External / System",
      mono: Boolean(transaction.sourceWalletId),
    },
    {
      label: "Target Wallet",
      value: transaction.targetWalletId ?? "External / System",
      mono: Boolean(transaction.targetWalletId),
    },
    { label: "Description", value: transaction.description || "—" },
    {
      label: "Correlation ID",
      value: transaction.correlationId || "—",
      mono: Boolean(transaction.correlationId),
    },
    { label: "Occurred At", value: formatDateTime(transaction.occurredAt) },
    { label: "Recorded At", value: formatDateTime(transaction.createdAt) },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <div className="flex items-center justify-between pr-6">
            <DialogTitle>Transaction Details</DialogTitle>
            <Badge variant={transaction.status === "COMPLETED" ? "success" : "neutral"}>
              {transaction.status}
            </Badge>
          </div>
          <DialogDescription>
            {transaction.transactionType} · {transaction.currency}
          </DialogDescription>
        </DialogHeader>

        <div className="mt-3 rounded-md border border-border bg-subtle/40 px-4 py-3 text-center">
          <p className="text-[11px] font-medium uppercase tracking-wider text-secondary">
            Amount
          </p>
          <p className="mt-1 text-2xl font-semibold text-primary">
            <MoneyDisplay amount={transaction.amount} currency={transaction.currency} />
          </p>
        </div>

        <div className="mt-3 divide-y divide-border rounded-md border border-border">
          {rows.map((row) => (
            <div
              key={row.label}
              className="flex items-start justify-between gap-4 px-3 py-2 text-xs"
            >
              <span className="text-secondary shrink-0">{row.label}</span>
              <span
                className={`text-right text-primary break-all ${
                  row.mono ? "font-mono text-[11px]" : "font-medium"
                }`}
              >
                {row.value}
              </span>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
