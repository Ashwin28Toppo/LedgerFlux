"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { MoneyDisplay } from "@/components/finance/MoneyDisplay";
import { StatusBadge } from "@/components/finance/StatusBadge";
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
  const [copiedField, setCopiedField] = useState<string | null>(null);

  if (!transaction) return null;

  const copyValue = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      toast.success(`${label} copied`);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      toast.error(`Failed to copy ${label}`);
    }
  };

  const rows: Array<{
    label: string;
    value: string;
    mono?: boolean;
    copyable?: boolean;
  }> = [
    {
      label: "Transaction ID",
      value: transaction.transactionId,
      mono: true,
      copyable: true,
    },
    {
      label: "Event ID",
      value: transaction.eventId,
      mono: true,
      copyable: true,
    },
    { label: "Event Type", value: transaction.eventType },
    {
      label: "Source Wallet",
      value: transaction.sourceWalletId ?? "External / System",
      mono: Boolean(transaction.sourceWalletId),
      copyable: Boolean(transaction.sourceWalletId),
    },
    {
      label: "Target Wallet",
      value: transaction.targetWalletId ?? "External / System",
      mono: Boolean(transaction.targetWalletId),
      copyable: Boolean(transaction.targetWalletId),
    },
    { label: "Description", value: transaction.description || "—" },
    {
      label: "Correlation ID",
      value: transaction.correlationId || "—",
      mono: Boolean(transaction.correlationId),
      copyable: Boolean(transaction.correlationId),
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
            <StatusBadge status={transaction.status} />
          </div>
          <DialogDescription>
            {transaction.transactionType} · {transaction.currency}
          </DialogDescription>
        </DialogHeader>

        <div className="mt-3 rounded-lg border border-border bg-subtle/40 px-4 py-4 text-center">
          <p className="text-[11px] font-medium uppercase tracking-wider text-secondary">
            Transaction Amount
          </p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-primary">
            <MoneyDisplay
              amount={transaction.amount}
              currency={transaction.currency}
            />
          </p>
        </div>

        <div className="mt-3 divide-y divide-border rounded-lg border border-border">
          {rows.map((row) => (
            <div
              key={row.label}
              className="flex items-start justify-between gap-4 px-3.5 py-2.5 text-xs"
            >
              <span className="text-secondary shrink-0">{row.label}</span>
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className={`text-right text-primary break-all ${
                    row.mono ? "font-mono text-[11px]" : "font-medium"
                  }`}
                >
                  {row.value}
                </span>
                {row.copyable && (
                  <button
                    type="button"
                    onClick={() => copyValue(row.label, row.value)}
                    className="shrink-0 rounded p-0.5 text-secondary transition-colors hover:bg-subtle hover:text-primary cursor-pointer"
                    aria-label={`Copy ${row.label}`}
                    title={`Copy ${row.label}`}
                  >
                    {copiedField === row.label ? (
                      <Check className="h-3.5 w-3.5 text-emerald" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
