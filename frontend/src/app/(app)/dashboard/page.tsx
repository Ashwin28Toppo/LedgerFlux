"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  ArrowUpRight,
  CalendarClock,
  Plus,
  Repeat,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { ActivityChart } from "@/components/finance/ActivityChart";
import { BalanceCard } from "@/components/finance/BalanceCard";
import { MoneyDisplay } from "@/components/finance/MoneyDisplay";
import { StatCard } from "@/components/finance/StatCard";
import { StatusBadge } from "@/components/finance/StatusBadge";
import { TransactionDetailDialog } from "@/components/finance/TransactionDetailDialog";
import { TransactionTable } from "@/components/finance/TransactionTable";
import { WalletCard } from "@/components/finance/WalletCard";
import { useCurrentUser } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import {
  computeMonthlyCashFlow,
  groupBalancesByCurrency,
} from "@/lib/analytics";
import {
  LedgerFluxApiError,
  recurringPaymentApi,
  scheduledPaymentApi,
  transactionApi,
  walletApi,
} from "@/lib/api-client";
import type {
  RecurringScheduleResponse,
  ScheduledTransferResponse,
  TransactionHistoryResponse,
  WalletResponse,
} from "@/lib/types/api";
import { formatDateTime } from "@/lib/utils";

interface UpcomingItem {
  id: string;
  kind: "SCHEDULED" | "RECURRING";
  label: string;
  amount: string | number;
  currency: string;
  nextAt: string;
  status: string;
  href: string;
}

export default function DashboardPage() {
  const { user, loadingUser } = useCurrentUser();
  const [wallets, setWallets] = useState<WalletResponse[]>([]);
  const [transactions, setTransactions] = useState<TransactionHistoryResponse[]>([]);
  const [totalTransactions, setTotalTransactions] = useState<number>(0);
  const [scheduledTransfers, setScheduledTransfers] = useState<
    ScheduledTransferResponse[]
  >([]);
  const [recurringSchedules, setRecurringSchedules] = useState<
    RecurringScheduleResponse[]
  >([]);
  const [automationError, setAutomationError] = useState(false);

  const [selectedCurrency, setSelectedCurrency] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedTx, setSelectedTx] =
    useState<TransactionHistoryResponse | null>(null);

  const fetchDashboard = useCallback(async () => {
    const [walletRes, txRes, schedRes, recurRes] = await Promise.allSettled([
      walletApi.listWallets(),
      transactionApi.listTransactions({ page: 0, size: 100 }),
      scheduledPaymentApi.list(0, 10),
      recurringPaymentApi.list(0, 10),
    ]);

    if (walletRes.status === "rejected" || txRes.status === "rejected") {
      const reason =
        walletRes.status === "rejected"
          ? walletRes.reason
          : txRes.status === "rejected"
            ? txRes.reason
            : null;
      throw reason instanceof Error
        ? reason
        : new Error("Failed to load dashboard data");
    }

    return {
      wallets: walletRes.value,
      transactions: txRes.value.content,
      totalTransactions: txRes.value.totalElements,
      scheduled:
        schedRes.status === "fulfilled" ? schedRes.value.content : null,
      recurring:
        recurRes.status === "fulfilled" ? recurRes.value.content : null,
      automationFailed:
        schedRes.status === "rejected" || recurRes.status === "rejected",
    };
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchDashboard();
      setWallets(data.wallets);
      setTransactions(data.transactions);
      setTotalTransactions(data.totalTransactions);
      if (data.scheduled) setScheduledTransfers(data.scheduled);
      if (data.recurring) setRecurringSchedules(data.recurring);
      setAutomationError(data.automationFailed);
    } catch (err) {
      setError(
        err instanceof LedgerFluxApiError
          ? err.message
          : "Failed to load dashboard data"
      );
    } finally {
      setLoading(false);
    }
  }, [fetchDashboard]);

  useEffect(() => {
    let active = true;
    fetchDashboard()
      .then((data) => {
        if (!active) return;
        setWallets(data.wallets);
        setTransactions(data.transactions);
        setTotalTransactions(data.totalTransactions);
        if (data.scheduled) setScheduledTransfers(data.scheduled);
        if (data.recurring) setRecurringSchedules(data.recurring);
        setAutomationError(data.automationFailed);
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
  }, [fetchDashboard]);

  const currencyBalances = useMemo(
    () => groupBalancesByCurrency(wallets),
    [wallets]
  );

  const activeCurrency = useMemo(() => {
    if (
      selectedCurrency &&
      currencyBalances.some((b) => b.currency === selectedCurrency)
    ) {
      return selectedCurrency;
    }
    return currencyBalances[0]?.currency ?? "";
  }, [selectedCurrency, currencyBalances]);

  const monthlyFlow = useMemo(() => {
    if (!activeCurrency) return null;
    return computeMonthlyCashFlow(
      transactions,
      activeCurrency,
      user?.userId
    );
  }, [transactions, activeCurrency, user?.userId]);

  const upcomingPayments = useMemo<UpcomingItem[]>(() => {
    const items: UpcomingItem[] = [];

    for (const s of scheduledTransfers) {
      if (s.status === "SCHEDULED") {
        items.push({
          id: `sched-${s.id}`,
          kind: "SCHEDULED",
          label: s.description || "Scheduled Transfer",
          amount: s.amount,
          currency: s.currency,
          nextAt: s.scheduledAt,
          status: s.status,
          href: "/scheduled-payments",
        });
      }
    }

    for (const r of recurringSchedules) {
      if (r.status === "ACTIVE" && r.nextExecutionAt) {
        items.push({
          id: `recur-${r.id}`,
          kind: "RECURRING",
          label: r.description || `${r.frequency} Recurring`,
          amount: r.amount,
          currency: r.currency,
          nextAt: r.nextExecutionAt,
          status: r.status,
          href: "/recurring-payments",
        });
      }
    }

    return items
      .sort(
        (a, b) => new Date(a.nextAt).getTime() - new Date(b.nextAt).getTime()
      )
      .slice(0, 5);
  }, [scheduledTransfers, recurringSchedules]);

  const scopeLabel = useMemo(() => {
    if (!monthlyFlow) return undefined;
    const base = `Current UTC month (${monthlyFlow.transactionCount} ${
      monthlyFlow.transactionCount === 1 ? "transaction" : "transactions"
    })`;
    return totalTransactions > transactions.length
      ? `${base} · Based on latest ${transactions.length} of ${totalTransactions} records`
      : base;
  }, [monthlyFlow, totalTransactions, transactions.length]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          loadingUser
            ? "Dashboard"
            : `Welcome back, ${user?.fullName ?? "User"}`
        }
        description="Real-time multi-currency wallet balances, cash-flow analytics, and upcoming automated payments."
        actions={
          <>
            <Button asChild size="sm">
              <Link href="/deposit">
                <ArrowDownToLine className="h-3.5 w-3.5" />
                Deposit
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
              <Link href="/scheduled-payments/new">
                <CalendarClock className="h-3.5 w-3.5" />
                Schedule Payment
              </Link>
            </Button>
          </>
        }
      />

      {error && <ErrorState message={error} onRetry={loadData} />}

      {/* Financial Overview */}
      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-32 w-full rounded-xl" />
          <div className="grid gap-4 sm:grid-cols-3">
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <BalanceCard
            summaries={currencyBalances}
            selectedCurrency={activeCurrency}
            onCurrencyChange={setSelectedCurrency}
            monthlyIncome={monthlyFlow?.income ?? null}
            monthlyExpenses={monthlyFlow?.expenses ?? null}
            netCashFlow={monthlyFlow?.net ?? null}
            isNetPositive={monthlyFlow?.isNetPositive ?? true}
            scopeLabel={scopeLabel}
          />

          {monthlyFlow && activeCurrency && (
            <div className="grid gap-4 sm:grid-cols-3">
              <StatCard
                label={`Monthly Income (${activeCurrency})`}
                value={
                  <MoneyDisplay
                    amount={monthlyFlow.income}
                    currency={activeCurrency}
                    sign="plus"
                  />
                }
                sublabel="Deposits & incoming transfers"
                icon={ArrowDownLeft}
                tone="positive"
              />
              <StatCard
                label={`Monthly Expenses (${activeCurrency})`}
                value={
                  <MoneyDisplay
                    amount={monthlyFlow.expenses}
                    currency={activeCurrency}
                    sign="minus"
                  />
                }
                sublabel="Withdrawals & outgoing transfers"
                icon={ArrowUpRight}
                tone="default"
              />
              <StatCard
                label={`Net Cash Flow (${activeCurrency})`}
                value={
                  <MoneyDisplay
                    amount={monthlyFlow.net}
                    currency={activeCurrency}
                    sign={
                      monthlyFlow.isNetPositive &&
                      monthlyFlow.net !== "0.00" &&
                      monthlyFlow.net !== "0"
                        ? "plus"
                        : "none"
                    }
                  />
                }
                sublabel={
                  monthlyFlow.isNetPositive
                    ? "Net positive this month"
                    : "Net outflow this month"
                }
                icon={TrendingUp}
                tone={monthlyFlow.isNetPositive ? "positive" : "negative"}
              />
            </div>
          )}
        </div>
      )}

      {/* Analytics & Upcoming Payments */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {loading ? (
            <Skeleton className="h-80 w-full" />
          ) : (
            <ActivityChart
              transactions={transactions}
              currentUserId={user?.userId}
              preferredCurrency={activeCurrency}
            />
          )}
        </div>

        <div>
          {loading ? (
            <Skeleton className="h-80 w-full" />
          ) : (
            <Card className="h-full">
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle>Upcoming Payments</CardTitle>
                  <p className="mt-0.5 text-xs text-secondary">
                    Scheduled & active recurring transfers
                  </p>
                </div>
                <Link
                  href="/scheduled-payments"
                  className="shrink-0 whitespace-nowrap text-xs font-medium text-emerald hover:underline"
                >
                  Manage
                </Link>
              </CardHeader>
              <CardContent className="p-0">
                {automationError ? (
                  <div className="p-5">
                    <ErrorState
                      message="Scheduled & recurring payment summaries are currently unavailable."
                      onRetry={loadData}
                    />
                  </div>
                ) : upcomingPayments.length === 0 ? (
                  <EmptyState
                    icon={CalendarClock}
                    title="No upcoming payments"
                    description="Schedule a one-time transfer or set up a recurring payment."
                    action={
                      <Button asChild size="sm" variant="outline">
                        <Link href="/scheduled-payments/new">
                          <Plus className="h-3.5 w-3.5" />
                          Schedule Transfer
                        </Link>
                      </Button>
                    }
                    className="m-4 py-8"
                  />
                ) : (
                  <div className="divide-y divide-border">
                    {upcomingPayments.map((item) => (
                      <Link
                        key={item.id}
                        href={item.href}
                        className="flex items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-subtle/50"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-subtle/60 text-secondary">
                            {item.kind === "RECURRING" ? (
                              <Repeat className="h-4 w-4 text-emerald" />
                            ) : (
                              <CalendarClock className="h-4 w-4 text-secondary" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium text-primary">
                              {item.label}
                            </p>
                            <p className="text-[11px] text-secondary">
                              {formatDateTime(item.nextAt)}
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0 space-y-1">
                          <p className="text-xs font-semibold text-primary">
                            <MoneyDisplay
                              amount={item.amount}
                              currency={item.currency}
                            />
                          </p>
                          <StatusBadge status={item.status} />
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Wallets Overview */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-primary">
            Your Wallets ({wallets.length})
          </h3>
          <div className="flex items-center gap-3">
            <Link
              href="/wallets?create=1"
              className="text-xs font-medium text-secondary hover:text-primary"
            >
              + New Wallet
            </Link>
            <Link
              href="/wallets"
              className="text-xs font-medium text-emerald hover:underline"
            >
              View all
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Skeleton className="h-36 rounded-xl" />
            <Skeleton className="h-36 rounded-xl" />
            <Skeleton className="h-36 rounded-xl" />
          </div>
        ) : wallets.length === 0 ? (
          <Card>
            <EmptyState
              icon={Wallet}
              title="No wallets yet"
              description="Create a currency wallet to deposit, withdraw, and transfer funds."
              action={
                <Button asChild size="sm">
                  <Link href="/wallets?create=1">
                    <Plus className="h-3.5 w-3.5" />
                    Create Wallet
                  </Link>
                </Button>
              }
              className="m-4"
            />
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {wallets.slice(0, 6).map((w) => (
              <WalletCard key={w.id} wallet={w} />
            ))}
          </div>
        )}
      </section>

      {/* Recent Activity */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Recent Activity</CardTitle>
            <p className="mt-0.5 text-xs text-secondary">
              Latest completed deposits, withdrawals, and transfers
            </p>
          </div>
          <Link
            href="/transactions"
            className="shrink-0 whitespace-nowrap text-xs font-medium text-emerald hover:underline"
          >
            View all
          </Link>
        </CardHeader>
        <CardContent className="p-0">
          <TransactionTable
            transactions={transactions.slice(0, 8)}
            currentUserId={user?.userId}
            loading={loading}
            onSelect={setSelectedTx}
          />
        </CardContent>
      </Card>

      <TransactionDetailDialog
        transaction={selectedTx}
        open={Boolean(selectedTx)}
        onOpenChange={(open) => {
          if (!open) setSelectedTx(null);
        }}
      />
    </div>
  );
}
