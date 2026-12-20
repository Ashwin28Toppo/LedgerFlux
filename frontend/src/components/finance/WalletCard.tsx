"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { MoneyDisplay } from "@/components/finance/MoneyDisplay";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type { WalletResponse, WalletStatus } from "@/lib/types/api";
import { truncateUuid } from "@/lib/utils";

const STATUS_BADGE: Record<WalletStatus, "success" | "warning" | "error"> = {
  ACTIVE: "success",
  FROZEN: "warning",
  CLOSED: "error",
};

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
    <Card className="transition-colors hover:border-border-strong">
      <CardContent className="p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center rounded border border-border bg-subtle px-2 py-0.5 text-xs font-semibold tracking-wide text-primary">
            {wallet.currency}
          </span>
          <Badge variant={STATUS_BADGE[wallet.status] ?? "neutral"}>
            {wallet.status}
          </Badge>
        </div>

        <div className="mt-3">
          <p className="text-[11px] font-medium uppercase tracking-wider text-secondary">
            Available Balance
          </p>
          <p className="mt-0.5 text-xl font-semibold tracking-tight text-primary">
            <MoneyDisplay amount={wallet.balance} currency={wallet.currency} />
          </p>
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5">
          <button
            type="button"
            onClick={copyId}
            className="inline-flex items-center gap-1.5 font-mono text-[11px] text-secondary hover:text-primary cursor-pointer"
            title={`Copy full Wallet ID: ${wallet.id}`}
          >
            <span>{truncateUuid(wallet.id, 6)}</span>
            {copied ? (
              <Check className="h-3 w-3 text-emerald" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
          </button>

          {showActions && wallet.status === "ACTIVE" && (
            <div className="flex items-center gap-2 text-xs font-medium">
              <Link
                href={`/deposit?walletId=${wallet.id}`}
                className="text-emerald hover:underline"
              >
                Deposit
              </Link>
              <span className="text-border-strong">·</span>
              <Link
                href={`/transfer?sourceWalletId=${wallet.id}`}
                className="text-secondary hover:text-primary hover:underline"
              >
                Transfer
              </Link>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
