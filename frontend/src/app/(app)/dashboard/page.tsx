"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  Plus,
  RefreshCw,
} from "lucide-react";
import { ActivityChart } from "@/components/finance/ActivityChart";
import { MoneyDisplay } from "@/components/finance/MoneyDisplay";
import { TransactionDetailDialog } from "@/components/finance/TransactionDetailDialog";
import { TransactionTable } from "@/components/finance/TransactionTable";
import { WalletCard } from "@/components/finance/WalletCard";
import { useCurrentUser } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { LedgerFluxApiError, transactionApi, walletApi } from "@/lib/api-client";
import { sumSameCurrency } from "@/lib/money";
import type { TransactionHistoryResponse, WalletResponse } from "@/lib/types/api";

export default function DashboardPage() {
  const { user, loadingUser } = useCurrentUser();
  const [wallets, setWallets] = useState<WalletResponse[]>([]);
  const [transactions, setTransactions] = useState<TransactionHistoryResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedTx, setSelectedTx] = useState<TransactionHistoryResponse | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [walletList, txPage] = await Promise.all([
        walletApi.listWallets(),
        transactionApi.listTransactions({ page: 0, size: 20 }),
      ]);
      setWallets(walletList);
      setTransactions(txPage.content);
    } catch (err) {
      setError(
        err instanceof LedgerFluxApiError
          ? err.message
          : "Failed to load dashboard data"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      walletApi.listWallets(),
      transactionApi.listTransactions({ page: 0, size: 20 }),
    ])
      .then(([walletList, txPage]) => {
        if (!active) return;
        setWallets(walletList);
        setTransactions(txPage.content);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof LedgerFluxApiError
            ? err.message
            : "Failed to load dashboard data"
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Group wallet balances strictly by currency; never combine different currencies.
  const currencyTotals = useMemo(() => {
    const grouped = new Map<string, Array<string | number>>();
    for (const w of wallets) {
      const list = grouped.get(w.currency) ?? [];
      list.push(w.balance);
      grouped.set(w.currency, list);
    }
    return Array.from(grouped.entries()).map(([currency, amounts]) => ({
      currency,
      total: sumSameCurrency(amounts, currency),
      count: amounts.length,
    }));
  }, [wallets]);

  // Compute same-currency inflow/outflow summaries from loaded recent transactions
  const flowSummaries = useMemo(() => {
    const map = new Map<
      string,
      { deposits: Array<string | number>; outflows: Array<string | number> }
    >();
    for (const tx of transactions) {
      const bucket = map.get(tx.currency) ?? { deposits: [], outflows: [] };
      const isIncomingTransfer =
        tx.transactionType === "TRANSFER" &&
        user?.userId &&
        tx.targetUserId === user.userId &&
        tx.sourceUserId !== user.userId;

      if (tx.transactionType === "DEPOSIT" || isIncomingTransfer) {
        bucket.deposits.push(tx.amount);
      } else {
        bucket.outflows.push(tx.amount);
      }
      map.set(tx.currency, bucket);
    }
    return Array.from(map.entries()).map(([currency, data]) => ({
      currency,
      inflow: sumSameCurrency(data.deposits, currency),
      outflow: sumSameCurrency(data.outflows, currency),
    }));
  }, [transactions, user]);

  return (
    <div className="space-y-6">
      {/* Header & Quick Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          {loadingUser ? (
            <Skeleton className="h-6 w-48" />
          ) : (
            <h2 className="text-lg font-semibold tracking-tight text-primary">
              Welcome back, {user?.fullName ?? "User"}
            </h2>
          )}
          <p className="text-xs text-secondary mt-0.5">
            Your multi-currency wallet balances and recent ledger activity
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild size="sm">
            <Link href="/deposit">
              <ArrowDownToLine className="h-3.5 w-3.5" />
              Add Money
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/withdraw">
              <ArrowUpFromLine className="h-3.5 w-3.5" />
              Withdraw
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/transfer">
              <ArrowLeftRight className="h-3.5 w-3.5" />
              Transfer
            </Link>
          </Button>
          <Button asChild variant="secondary" size="sm">
            <Link href="/wallets?create=1">
              <Plus className="h-3.5 w-3.5" />
              Create Wallet
            </Link>
          </Button>
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-md border border-[#dc2626]/30 bg-[#fee2e2]/60 px-4 py-3 text-xs text-[#b91c1c] dark:bg-[#dc2626]/10 dark:text-[#f87171]">
          <span>{error}</span>
          <Button variant="outline" size="sm" onClick={loadData}>
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </Button>
        </div>
      )}

      {/* Balance Summary (only same-currency totals) */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : currencyTotals.length === 1 ? (
        <Card>
          <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-secondary">
                Total Balance ({currencyTotals[0].currency})
              </p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-primary">
                <MoneyDisplay
                  amount={currencyTotals[0].total}
                  currency={currencyTotals[0].currency}
                />
              </p>
            </div>
            {flowSummaries.length === 1 && (
              <div className="flex gap-6 border-t border-border pt-3 sm:border-t-0 sm:pt-0">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-secondary">
                    Recent Inflows
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-emerald">
                    <MoneyDisplay
                      amount={flowSummaries[0].inflow}
                      currency={flowSummaries[0].currency}
                      sign="plus"
                    />
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-secondary">
                    Recent Outflows
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-primary">
                    <MoneyDisplay
                      amount={flowSummaries[0].outflow}
                      currency={flowSummaries[0].currency}
                      sign="minus"
                    />
                  </p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      {/* Wallets Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-primary">
            Your Wallets ({wallets.length})
          </h3>
          <Link
            href="/wallets"
            className="text-xs font-medium text-emerald hover:underline"
          >
            Manage wallets
          </Link>
        </div>

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
          </div>
        ) : wallets.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-8 text-center">
              <p className="text-sm font-medium text-primary">
                No wallets yet
              </p>
              <p className="mt-1 text-xs text-secondary">
                Create your first ISO-4217 currency wallet to start transacting.
              </p>
              <Button asChild size="sm" className="mt-4">
                <Link href="/wallets?create=1">Create Wallet</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {wallets.map((wallet) => (
              <WalletCard key={wallet.id} wallet={wallet} />
            ))}
          </div>
        )}
      </section>

      {/* Activity Chart & Income/Expense Summary */}
      {!loading && transactions.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <ActivityChart
              transactions={transactions}
              currentUserId={user?.userId}
            />
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Inflow & Outflow by Currency</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border p-0">
              {flowSummaries.map((item) => (
                <div
                  key={item.currency}
                  className="flex items-center justify-between px-5 py-3 text-xs"
                >
                  <span className="font-semibold text-primary">
                    {item.currency}
                  </span>
                  <div className="text-right space-y-0.5">
                    <div className="text-emerald font-medium">
                      <MoneyDisplay
                        amount={item.inflow}
                        currency={item.currency}
                        sign="plus"
                      />
                    </div>
                    <div className="text-secondary">
                      <MoneyDisplay
                        amount={item.outflow}
                        currency={item.currency}
                        sign="minus"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Recent Transactions */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle>Recent Transactions</CardTitle>
          <Link
            href="/transactions"
            className="text-xs font-medium text-emerald hover:underline"
          >
            View all
          </Link>
        </CardHeader>
        <TransactionTable
          transactions={transactions.slice(0, 8)}
          currentUserId={user?.userId}
          loading={loading}
          onSelect={(tx) => setSelectedTx(tx)}
        />
      </Card>

      <TransactionDetailDialog
        transaction={selectedTx}
        open={Boolean(selectedTx)}
        onOpenChange={(open) => !open && setSelectedTx(null)}
      />
    </div>
  );
}
