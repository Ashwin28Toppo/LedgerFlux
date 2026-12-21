import { Info, ShieldCheck } from "lucide-react";
import { MoneyDisplay } from "@/components/finance/MoneyDisplay";
import { StatusBadge } from "@/components/finance/StatusBadge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { computeProjectedBalance, SUPPORTED_CURRENCIES } from "@/lib/money";
import type { WalletResponse } from "@/lib/types/api";
import { cn, truncateUuid } from "@/lib/utils";

interface WalletSummaryPanelProps {
  wallet: WalletResponse | null;
  amount: string;
  direction: "credit" | "debit";
  idempotencyKey: string;
  notice?: string;
}

export function WalletSummaryPanel({
  wallet,
  amount,
  direction,
  idempotencyKey,
  notice,
}: WalletSummaryPanelProps) {
  const projected =
    wallet && amount.trim()
      ? computeProjectedBalance(wallet.balance, amount, wallet.currency, direction)
      : null;

  const currencyMeta = wallet
    ? SUPPORTED_CURRENCIES.find(
        (c) => c.code === wallet.currency.toUpperCase()
      )
    : null;

  return (
    <div className="space-y-4">
      <Card className="relative overflow-hidden">
        <div
          className={cn(
            "pointer-events-none absolute inset-x-0 top-0 h-0.5",
            direction === "credit"
              ? "bg-gradient-to-r from-emerald/80 via-emerald/40 to-transparent"
              : "bg-gradient-to-r from-slate-400/70 via-slate-400/30 to-transparent dark:from-slate-500/70"
          )}
          aria-hidden="true"
        />

        <CardHeader className="pb-3">
          <CardTitle>
            {direction === "credit"
              ? "Target Wallet Summary"
              : "Source Wallet Summary"}
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-4">
          {!wallet ? (
            <p className="text-xs text-secondary">
              Select an active wallet to view its available balance.
            </p>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="inline-flex h-7 items-center rounded-md border border-border bg-subtle px-2 text-xs font-bold tracking-wider text-primary">
                    {wallet.currency}
                  </span>
                  <span className="truncate text-xs font-medium text-secondary">
                    {currencyMeta?.name ?? `${wallet.currency} Account`}
                  </span>
                </div>
                <StatusBadge status={wallet.status} />
              </div>

              <div className="rounded-lg border border-border/80 bg-subtle/40 p-3.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-secondary">
                  Available Balance
                </p>
                <p className="mt-1 text-2xl font-semibold tracking-tight text-primary tabular-nums">
                  <MoneyDisplay
                    amount={wallet.balance}
                    currency={wallet.currency}
                  />
                </p>
              </div>

              <div className="space-y-2.5 border-t border-border pt-3 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-secondary">Projected Balance</span>
                  <span
                    className={cn(
                      "font-semibold tabular-nums",
                      projected !== null
                        ? direction === "credit"
                          ? "text-emerald"
                          : "text-primary"
                        : "text-muted"
                    )}
                  >
                    {projected !== null ? (
                      <MoneyDisplay
                        amount={projected}
                        currency={wallet.currency}
                      />
                    ) : (
                      "—"
                    )}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-secondary">Account ID</span>
                  <span className="font-mono text-[11px] text-primary">
                    {truncateUuid(wallet.id, 6)}
                  </span>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-2.5 p-4 text-xs text-secondary">
          <div className="flex items-center gap-2 font-medium text-primary">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald" />
            <span>Idempotent Execution</span>
          </div>
          <p className="leading-relaxed">
            Protected by an automatic{" "}
            <span className="font-mono text-[11px] text-primary">
              Idempotency-Key
            </span>{" "}
            (
            <span className="font-mono text-[11px]">
              {truncateUuid(idempotencyKey, 6)}
            </span>
            ) to prevent duplicate charges on retries.
          </p>
          {notice && (
            <div className="flex items-start gap-2 rounded-lg border border-border bg-subtle/50 p-2.5 text-[11px] leading-relaxed">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-secondary" />
              <span>{notice}</span>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
