import { Info, ShieldCheck } from "lucide-react";
import { MoneyDisplay } from "@/components/finance/MoneyDisplay";
import { StatusBadge } from "@/components/finance/StatusBadge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { computeProjectedBalance } from "@/lib/money";
import type { WalletResponse } from "@/lib/types/api";
import { truncateUuid } from "@/lib/utils";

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

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>
            {direction === "credit" ? "Target Wallet Summary" : "Source Wallet Summary"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {!wallet ? (
            <p className="text-xs text-secondary">
              Select an active wallet to view its available balance.
            </p>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center rounded-md border border-border bg-subtle px-2.5 py-0.5 text-xs font-semibold text-primary">
                  {wallet.currency}
                </span>
                <StatusBadge status={wallet.status} />
              </div>

              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-secondary">
                  Available Balance
                </p>
                <p className="mt-1 text-2xl font-semibold tracking-tight text-primary">
                  <MoneyDisplay amount={wallet.balance} currency={wallet.currency} />
                </p>
              </div>

              <div className="border-t border-border pt-3 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-secondary">Projected Balance</span>
                  <span className="font-semibold text-primary">
                    {projected !== null ? (
                      <MoneyDisplay amount={projected} currency={wallet.currency} />
                    ) : (
                      "—"
                    )}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-secondary">Wallet ID</span>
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
        <CardContent className="p-4 space-y-2.5 text-xs text-secondary">
          <div className="flex items-center gap-2 font-medium text-primary">
            <ShieldCheck className="h-4 w-4 text-emerald shrink-0" />
            <span>Idempotent Execution</span>
          </div>
          <p className="leading-relaxed">
            Protected by an automatic{" "}
            <span className="font-mono text-[11px] text-primary">
              Idempotency-Key
            </span>{" "}
            (<span className="font-mono text-[11px]">{truncateUuid(idempotencyKey, 6)}</span>) to
            prevent duplicate charges on retries.
          </p>
          {notice && (
            <div className="flex items-start gap-2 rounded-md border border-border bg-subtle/50 p-2.5 text-[11px] leading-relaxed">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-secondary" />
              <span>{notice}</span>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
