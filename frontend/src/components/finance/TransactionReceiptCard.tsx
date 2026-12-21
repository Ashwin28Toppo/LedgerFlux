"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, CheckCircle2, Copy } from "lucide-react";
import { toast } from "sonner";
import { MoneyDisplay } from "@/components/finance/MoneyDisplay";
import { StatusBadge } from "@/components/finance/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { TransactionResponse, WalletResponse } from "@/lib/types/api";
import { formatDateTime } from "@/lib/utils";

interface TransactionReceiptCardProps {
  title: string;
  transaction: TransactionResponse;
  updatedWallet?: WalletResponse | null;
  onReset: () => void;
  resetLabel: string;
}

export function TransactionReceiptCard({
  title,
  transaction,
  updatedWallet,
  onReset,
  resetLabel,
}: TransactionReceiptCardProps) {
  const [copied, setCopied] = useState(false);

  const copyTxId = async () => {
    try {
      await navigator.clipboard.writeText(transaction.transactionId);
      setCopied(true);
      toast.success("Transaction ID copied");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Failed to copy Transaction ID");
    }
  };

  return (
    <Card className="relative max-w-2xl overflow-hidden shadow-[var(--shadow-elevated)]">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald via-emerald/70 to-teal-400"
        aria-hidden="true"
      />

      <CardHeader className="flex flex-wrap items-center justify-between gap-2 space-y-0 pt-5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-soft text-emerald">
            <CheckCircle2 className="h-4 w-4" />
          </span>
          <CardTitle className="text-base">{title}</CardTitle>
        </div>
        <div className="flex items-center gap-2">
          {transaction.replayed && (
            <Badge variant="info">Idempotent Replay</Badge>
          )}
          <StatusBadge status={transaction.status} />
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="rounded-xl border border-border bg-subtle/40 px-4 py-5 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-secondary">
            {transaction.transactionType} Amount
          </p>
          <p className="mt-1.5 text-3xl font-semibold tracking-tight text-primary tabular-nums">
            <MoneyDisplay
              amount={transaction.amount}
              currency={transaction.currency}
            />
          </p>
        </div>

        <div className="divide-y divide-border rounded-xl border border-border text-xs">
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <span className="text-secondary shrink-0">Transaction Reference</span>
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-mono text-[11px] text-primary break-all text-right">
                {transaction.transactionId}
              </span>
              <button
                type="button"
                onClick={copyTxId}
                className="shrink-0 rounded p-1 text-secondary transition-colors hover:bg-subtle hover:text-primary cursor-pointer"
                aria-label="Copy Transaction ID"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>

          {updatedWallet && (
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <span className="text-secondary shrink-0">
                Updated Wallet Balance
              </span>
              <span className="font-semibold text-emerald tabular-nums">
                <MoneyDisplay
                  amount={updatedWallet.balance}
                  currency={updatedWallet.currency}
                />
              </span>
            </div>
          )}

          {transaction.description && (
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <span className="text-secondary shrink-0">Description</span>
              <span className="text-primary text-right">
                {transaction.description}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <span className="text-secondary shrink-0">Timestamp</span>
            <span className="text-primary tabular-nums">
              {formatDateTime(transaction.createdAt)}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5 pt-1">
          <Button type="button" onClick={onReset}>
            {resetLabel}
          </Button>
          <Button asChild variant="outline">
            <Link href="/transactions">View Transactions</Link>
          </Button>
          <Button asChild variant="ghost">
            <Link href="/dashboard">Back to Overview</Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
