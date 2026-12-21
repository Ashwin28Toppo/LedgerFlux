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
    <Card className="max-w-2xl">
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald" />
          <CardTitle>{title}</CardTitle>
        </div>
        <div className="flex items-center gap-2">
          {transaction.replayed && (
            <Badge variant="info">Idempotent Replay</Badge>
          )}
          <StatusBadge status={transaction.status} />
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="rounded-lg border border-border bg-subtle/40 p-4 text-center">
          <p className="text-[11px] font-medium uppercase tracking-wider text-secondary">
            {transaction.transactionType} Amount
          </p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-primary">
            <MoneyDisplay
              amount={transaction.amount}
              currency={transaction.currency}
            />
          </p>
        </div>

        <div className="divide-y divide-border rounded-lg border border-border text-xs">
          <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
            <span className="text-secondary">Transaction Reference</span>
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-mono text-[11px] text-primary break-all text-right">
                {transaction.transactionId}
              </span>
              <button
                type="button"
                onClick={copyTxId}
                className="shrink-0 rounded p-0.5 text-secondary transition-colors hover:bg-subtle hover:text-primary cursor-pointer"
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
            <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
              <span className="text-secondary">Updated Wallet Balance</span>
              <span className="font-semibold text-emerald">
                <MoneyDisplay
                  amount={updatedWallet.balance}
                  currency={updatedWallet.currency}
                />
              </span>
            </div>
          )}
          {transaction.description && (
            <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
              <span className="text-secondary">Description</span>
              <span className="text-primary text-right">
                {transaction.description}
              </span>
            </div>
          )}
          <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
            <span className="text-secondary">Timestamp</span>
            <span className="text-primary">
              {formatDateTime(transaction.createdAt)}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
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
