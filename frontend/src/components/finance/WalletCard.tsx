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
import { SUPPORTED_CURRENCIES } from "@/lib/money";
import type { WalletResponse } from "@/lib/types/api";
import { cn, formatDateTime, truncateUuid } from "@/lib/utils";

interface WalletCardProps {
  wallet: WalletResponse;
  showActions?: boolean;
}

export function WalletCard({ wallet, showActions = true }: WalletCardProps) {
  const [copied, setCopied] = useState(false);

  const currencyMeta = SUPPORTED_CURRENCIES.find(
    (c) => c.code === wallet.currency.toUpperCase()
  );
  const isActive = wallet.status === "ACTIVE";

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
    <Card className="relative flex flex-col justify-between overflow-hidden transition-all duration-150 hover:-translate-y-0.5 hover:border-border-strong hover:shadow-[var(--shadow-elevated)]">
      {isActive && (
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-emerald/80 via-emerald/40 to-transparent"
          aria-hidden="true"
        />
      )}

      <CardContent className="flex flex-1 flex-col justify-between p-5">
        <div>
          {/* Currency Header */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex h-8 min-w-[44px] items-center justify-center rounded-lg border border-border bg-subtle px-2 text-xs font-bold tracking-wider text-primary">
                {wallet.currency}
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-primary">
                  {currencyMeta?.name ?? `${wallet.currency} Account`}
                </p>
                <p className="text-[10px] text-secondary">
                  ISO-4217 Ledger
                </p>
              </div>
            </div>
            <StatusBadge status={wallet.status} />
          </div>

          {/* Balance */}
          <div className="mt-5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-secondary">
              Available Balance
            </p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-primary tabular-nums sm:text-[26px]">
              <MoneyDisplay amount={wallet.balance} currency={wallet.currency} />
            </p>
          </div>

          {/* Scannable Account Details Strip */}
          <div className="mt-4 grid grid-cols-2 gap-2 rounded-lg border border-border/80 bg-subtle/40 px-3 py-2">
            <div className="min-w-0">
              <p className="text-[10px] font-medium uppercase tracking-wider text-muted">
                Account ID
              </p>
              <button
                type="button"
                onClick={copyId}
                className="mt-0.5 inline-flex items-center gap-1 font-mono text-[11px] font-medium text-secondary transition-colors hover:text-primary cursor-pointer"
                title={`Copy full Wallet ID: ${wallet.id}`}
              >
                <span className="truncate">{truncateUuid(wallet.id, 6)}</span>
                {copied ? (
                  <Check className="h-3 w-3 shrink-0 text-emerald" />
                ) : (
                  <Copy className="h-3 w-3 shrink-0" />
                )}
              </button>
            </div>

            <div className="min-w-0 text-right">
              <p className="text-[10px] font-medium uppercase tracking-wider text-muted">
                Opened
              </p>
              <p className="mt-0.5 truncate text-[11px] font-medium text-secondary">
                {formatDateTime(wallet.createdAt)}
              </p>
            </div>
          </div>
        </div>

        {showActions && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3.5">
            {isActive ? (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
                <Link
                  href={`/deposit?walletId=${wallet.id}`}
                  className="inline-flex items-center gap-1 rounded-md border border-emerald/25 bg-emerald-soft px-2.5 py-1 text-emerald transition-colors hover:bg-emerald/15"
                >
                  <ArrowDownToLine className="h-3 w-3" />
                  Deposit
                </Link>
                <Link
                  href={`/withdraw?walletId=${wallet.id}`}
                  className="inline-flex items-center gap-1 rounded-md border border-border bg-subtle/60 px-2.5 py-1 text-primary transition-colors hover:bg-subtle"
                >
                  <ArrowUpFromLine className="h-3 w-3" />
                  Withdraw
                </Link>
                <Link
                  href={`/transfer?sourceWalletId=${wallet.id}`}
                  className="inline-flex items-center gap-1 rounded-md border border-border bg-subtle/60 px-2.5 py-1 text-primary transition-colors hover:bg-subtle"
                >
                  <ArrowLeftRight className="h-3 w-3" />
                  Transfer
                </Link>
              </div>
            ) : (
              <span className={cn("text-[11px] text-secondary")}>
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
