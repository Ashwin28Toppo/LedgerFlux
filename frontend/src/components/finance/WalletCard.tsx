"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  Check,
  Copy,
  History,
} from "lucide-react";
import { toast } from "sonner";
import { MoneyDisplay } from "@/components/finance/MoneyDisplay";
import { StatusBadge } from "@/components/finance/StatusBadge";
import { Card, CardContent } from "@/components/ui/card";
import type { WalletResponse } from "@/lib/types/api";
import { formatDateTime, truncateUuid } from "@/lib/utils";

interface WalletCardProps {
  wallet: WalletResponse;
  showActions?: boolean;
}

export function WalletCard({ wallet, showActions = true }: WalletCardProps) {
  const [copied, setCopied] = useState(false);

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(wallet.id);
      setCopied(true);
      toast.success("Wallet ID copied");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Failed to copy Wallet ID");
    }
  };

  return (
    <Card className="flex flex-col justify-between transition-colors hover:border-border-strong">
      <CardContent className="p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center rounded-md border border-border bg-subtle px-2.5 py-0.5 text-xs font-semibold tracking-wide text-primary">
              {wallet.currency}
            </span>
            <button
              type="button"
              onClick={copyId}
              className="inline-flex items-center gap-1 font-mono text-[11px] text-secondary transition-colors hover:text-primary cursor-pointer"
              title={`Copy full Wallet ID: ${wallet.id}`}
            >
              <span>{truncateUuid(wallet.id, 6)}</span>
              {copied ? (
                <Check className="h-3 w-3 text-emerald" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
            </button>
          </div>
          <StatusBadge status={wallet.status} />
        </div>

        <div className="mt-4">
          <p className="text-[11px] font-medium uppercase tracking-wider text-secondary">
            Available Balance
          </p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-primary">
            <MoneyDisplay amount={wallet.balance} currency={wallet.currency} />
          </p>
          <p className="mt-1 text-[11px] text-muted">
            Created {formatDateTime(wallet.createdAt)}
          </p>
        </div>

        {showActions && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
            {wallet.status === "ACTIVE" ? (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
                <Link
                  href={`/deposit?walletId=${wallet.id}`}
                  className="inline-flex items-center gap-1 rounded-md border border-emerald/25 bg-emerald-soft px-2 py-1 text-emerald transition-colors hover:bg-emerald/15"
                >
                  <ArrowDownToLine className="h-3 w-3" />
                  Deposit
                </Link>
                <Link
                  href={`/withdraw?walletId=${wallet.id}`}
                  className="inline-flex items-center gap-1 rounded-md border border-border bg-subtle/60 px-2 py-1 text-primary transition-colors hover:bg-subtle"
                >
                  <ArrowUpFromLine className="h-3 w-3" />
                  Withdraw
                </Link>
                <Link
                  href={`/transfer?sourceWalletId=${wallet.id}`}
                  className="inline-flex items-center gap-1 rounded-md border border-border bg-subtle/60 px-2 py-1 text-primary transition-colors hover:bg-subtle"
                >
                  <ArrowLeftRight className="h-3 w-3" />
                  Transfer
                </Link>
              </div>
            ) : (
              <span className="text-[11px] text-secondary">
                Transactions disabled ({wallet.status.toLowerCase()})
              </span>
            )}

            <Link
              href={`/transactions?walletId=${wallet.id}`}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-secondary transition-colors hover:text-primary"
              title="View transactions for this wallet"
            >
              <History className="h-3 w-3" />
              Activity
            </Link>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
