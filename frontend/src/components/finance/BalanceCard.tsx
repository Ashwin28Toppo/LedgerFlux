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
import { cn } from "@/lib/utils";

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
      <Card className="relative overflow-hidden">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-emerald/70 via-emerald to-teal-400/70"
          aria-hidden="true"
        />
        <CardContent className="flex items-center justify-between gap-4 p-5 sm:p-6">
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
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-subtle/60 text-emerald">
            <Wallet className="h-5 w-5" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="relative overflow-hidden shadow-[var(--shadow-elevated)]">
      {/* Subtle top emerald accent bar */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-emerald/80 via-emerald to-teal-400/70"
        aria-hidden="true"
      />
      {/* Soft ambient corner glow */}
      <div
        className="pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full bg-emerald/8 blur-2xl"
        aria-hidden="true"
      />

      <CardContent className="relative p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-secondary">
                Total {active.currency} Balance
              </span>
              <span className="rounded-md border border-border bg-subtle/80 px-2 py-0.5 text-[10px] font-medium text-secondary">
                {active.walletCount}{" "}
                {active.walletCount === 1 ? "wallet" : "wallets"}
              </span>

              {summaries.length > 1 && summaries.length <= 4 && (
                <div
                  className="inline-flex rounded-lg border border-border bg-subtle/70 p-0.5"
                  role="group"
                  aria-label="Select balance currency"
                >
                  {summaries.map((s) => (
                    <button
                      key={s.currency}
                      type="button"
                      onClick={() => onCurrencyChange(s.currency)}
                      className={cn(
                        "rounded-md px-2 py-0.5 text-[11px] font-semibold transition-all duration-150 cursor-pointer",
                        s.currency === active.currency
                          ? "bg-surface text-primary shadow-2xs"
                          : "text-secondary hover:text-primary"
                      )}
                    >
                      {s.currency}
                    </button>
                  ))}
                </div>
              )}

              {summaries.length > 4 && (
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

            <div className="text-2xl font-semibold tracking-tight text-primary tabular-nums sm:text-3xl">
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
              <div className="grid grid-cols-1 gap-3 border-t border-border pt-4 sm:grid-cols-3 sm:gap-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
                <div className="rounded-lg bg-subtle/40 px-3 py-2 sm:bg-transparent sm:p-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-secondary">
                    Monthly Inflow
                  </p>
                  <p className="mt-1 text-sm font-semibold text-emerald tabular-nums">
                    <MoneyDisplay
                      amount={monthlyIncome}
                      currency={active.currency}
                      sign="plus"
                    />
                  </p>
                </div>
                <div className="rounded-lg bg-subtle/40 px-3 py-2 sm:bg-transparent sm:p-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-secondary">
                    Monthly Outflow
                  </p>
                  <p className="mt-1 text-sm font-semibold text-primary tabular-nums">
                    <MoneyDisplay
                      amount={monthlyExpenses}
                      currency={active.currency}
                      sign="minus"
                    />
                  </p>
                </div>
                <div className="rounded-lg bg-subtle/40 px-3 py-2 sm:bg-transparent sm:p-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-secondary">
                    Net Cash Flow
                  </p>
                  <p
                    className={cn(
                      "mt-1 text-sm font-semibold tabular-nums",
                      isNetPositive
                        ? "text-emerald"
                        : "text-[#dc2626] dark:text-[#f87171]"
                    )}
                  >
                    <MoneyDisplay
                      amount={netCashFlow}
                      currency={active.currency}
                      sign={
                        isNetPositive &&
                        netCashFlow !== "0.00" &&
                        netCashFlow !== "0"
                          ? "plus"
                          : "none"
                      }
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
