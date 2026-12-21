"use client";

import { Wallet } from "lucide-react";
import { MoneyDisplay } from "@/components/finance/MoneyDisplay";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface CurrencyBalanceSummary {
  currency: string;
  total: string;
  walletCount: number;
}

interface BalanceCardProps {
  summaries: CurrencyBalanceSummary[];
  selectedCurrency: string;
  onCurrencyChange: (currency: string) => void;
  monthlyIncome?: string | null;
  monthlyExpenses?: string | null;
  netCashFlow?: string | null;
  isNetPositive?: boolean;
  scopeLabel?: string;
}

export function BalanceCard({
  summaries,
  selectedCurrency,
  onCurrencyChange,
  monthlyIncome,
  monthlyExpenses,
  netCashFlow,
  isNetPositive = true,
  scopeLabel,
}: BalanceCardProps) {
  const active =
    summaries.find((s) => s.currency === selectedCurrency) ?? summaries[0];

  if (!active) {
    return (
      <Card>
        <CardContent className="flex items-center justify-between p-5">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-secondary">
              Total Balance
            </p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-primary">
              No wallets yet
            </p>
            <p className="mt-1 text-xs text-secondary">
              Create your first currency wallet to start managing funds.
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-subtle/60 text-secondary">
            <Wallet className="h-5 w-5" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <span className="text-[11px] font-medium uppercase tracking-wider text-secondary">
                Total {active.currency} Balance
              </span>
              <span className="rounded border border-border bg-subtle px-1.5 py-0.5 text-[10px] font-medium text-secondary">
                {active.walletCount}{" "}
                {active.walletCount === 1 ? "wallet" : "wallets"}
              </span>
              {summaries.length > 1 && (
                <Select value={active.currency} onValueChange={onCurrencyChange}>
                  <SelectTrigger
                    className="h-7 w-24 text-xs"
                    aria-label="Select balance currency"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {summaries.map((s) => (
                      <SelectItem key={s.currency} value={s.currency}>
                        {s.currency}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <div className="text-2xl font-semibold tracking-tight text-primary sm:text-3xl">
              <MoneyDisplay amount={active.total} currency={active.currency} />
            </div>

            {scopeLabel && (
              <p className="text-[11px] text-secondary">{scopeLabel}</p>
            )}
          </div>

          {monthlyIncome !== undefined &&
            monthlyIncome !== null &&
            monthlyExpenses !== undefined &&
            monthlyExpenses !== null &&
            netCashFlow !== undefined &&
            netCashFlow !== null && (
              <div className="grid grid-cols-3 gap-4 border-t border-border pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-secondary">
                    Monthly Inflow
                  </p>
                  <p className="mt-1 text-sm font-semibold text-emerald">
                    <MoneyDisplay
                      amount={monthlyIncome}
                      currency={active.currency}
                      sign="plus"
                    />
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-secondary">
                    Monthly Outflow
                  </p>
                  <p className="mt-1 text-sm font-semibold text-primary">
                    <MoneyDisplay
                      amount={monthlyExpenses}
                      currency={active.currency}
                      sign="minus"
                    />
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-secondary">
                    Net Cash Flow
                  </p>
                  <p
                    className={`mt-1 text-sm font-semibold ${
                      isNetPositive
                        ? "text-emerald"
                        : "text-[#dc2626] dark:text-[#f87171]"
                    }`}
                  >
                    <MoneyDisplay
                      amount={netCashFlow}
                      currency={active.currency}
                      sign={isNetPositive && netCashFlow !== "0.00" && netCashFlow !== "0" ? "plus" : "none"}
                    />
                  </p>
                </div>
              </div>
            )}
        </div>
      </CardContent>
    </Card>
  );
}
