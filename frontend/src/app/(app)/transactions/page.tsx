"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { TransactionActivityFeed } from "@/components/finance/TransactionActivityFeed";
import { TransactionDetailDialog } from "@/components/finance/TransactionDetailDialog";
import { useCurrentUser } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  LedgerFluxApiError,
  transactionApi,
  walletApi,
} from "@/lib/api-client";
import { compareMoney, SUPPORTED_CURRENCIES } from "@/lib/money";
import type {
  PagedTransactionResponse,
  TransactionHistoryResponse,
  TransactionType,
  WalletResponse,
} from "@/lib/types/api";

const PAGE_SIZE = 20;

type PageSortOption = "DATE_DESC" | "DATE_ASC" | "AMOUNT_DESC" | "AMOUNT_ASC";

function TransactionsContent() {
  const { user } = useCurrentUser();
  const searchParams = useSearchParams();
  const initialWalletId = searchParams.get("walletId") ?? "ALL";

  const [wallets, setWallets] = useState<WalletResponse[]>([]);
  const [data, setData] = useState<PagedTransactionResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedTx, setSelectedTx] =
    useState<TransactionHistoryResponse | null>(null);

  // Backend-supported filter state
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [currencyFilter, setCurrencyFilter] = useState<string>("ALL");
  const [walletFilter, setWalletFilter] = useState<string>(initialWalletId);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(0);

  // Client-side quick search & sort scoped to the current page
  const [quickSearch, setQuickSearch] = useState("");
  const [sortBy, setSortBy] = useState<PageSortOption>("DATE_DESC");

  useEffect(() => {
    walletApi
      .listWallets()
      .then(setWallets)
      .catch(() => {});
  }, []);

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await transactionApi.listTransactions({
        type:
          typeFilter !== "ALL" ? (typeFilter as TransactionType) : undefined,
        currency: currencyFilter !== "ALL" ? currencyFilter : undefined,
        walletId: walletFilter !== "ALL" ? walletFilter : undefined,
        from: fromDate
          ? new Date(`${fromDate}T00:00:00.000Z`).toISOString()
          : undefined,
        to: toDate
          ? new Date(`${toDate}T23:59:59.999Z`).toISOString()
          : undefined,
        page,
        size: PAGE_SIZE,
      });
      setData(res);
    } catch (err) {
      setError(
        err instanceof LedgerFluxApiError
          ? err.message
          : "Failed to load transaction history"
      );
    } finally {
      setLoading(false);
    }
  }, [typeFilter, currencyFilter, walletFilter, fromDate, toDate, page]);

  useEffect(() => {
    let active = true;
    transactionApi
      .listTransactions({
        type:
          typeFilter !== "ALL" ? (typeFilter as TransactionType) : undefined,
        currency: currencyFilter !== "ALL" ? currencyFilter : undefined,
        walletId: walletFilter !== "ALL" ? walletFilter : undefined,
        from: fromDate
          ? new Date(`${fromDate}T00:00:00.000Z`).toISOString()
          : undefined,
        to: toDate
          ? new Date(`${toDate}T23:59:59.999Z`).toISOString()
          : undefined,
        page,
        size: PAGE_SIZE,
      })
      .then((res) => {
        if (!active) return;
        setData(res);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof LedgerFluxApiError
            ? err.message
            : "Failed to load transaction history"
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [typeFilter, currencyFilter, walletFilter, fromDate, toDate, page]);

  const handleOpenDetail = async (tx: TransactionHistoryResponse) => {
    setSelectedTx(tx);
    try {
      const fresh = await transactionApi.getTransaction(tx.transactionId);
      setSelectedTx(fresh);
    } catch {
      // Keep row data if detail refresh fails
    }
  };

  const resetFilters = () => {
    setTypeFilter("ALL");
    setCurrencyFilter("ALL");
    setWalletFilter("ALL");
    setFromDate("");
    setToDate("");
    setQuickSearch("");
    setSortBy("DATE_DESC");
    setPage(0);
  };

  const visibleRows = useMemo(() => {
    const rows = data?.content ?? [];
    const q = quickSearch.trim().toLowerCase();
    const filtered = q
      ? rows.filter(
          (tx) =>
            tx.transactionId.toLowerCase().includes(q) ||
            (tx.description?.toLowerCase().includes(q) ?? false) ||
            (tx.sourceWalletId?.toLowerCase().includes(q) ?? false) ||
            (tx.targetWalletId?.toLowerCase().includes(q) ?? false)
        )
      : [...rows];

    filtered.sort((a, b) => {
      if (sortBy === "AMOUNT_DESC") {
        return compareMoney(b.amount, a.amount);
      }
      if (sortBy === "AMOUNT_ASC") {
        return compareMoney(a.amount, b.amount);
      }
      const timeA = new Date(a.occurredAt || a.createdAt).getTime();
      const timeB = new Date(b.occurredAt || b.createdAt).getTime();
      return sortBy === "DATE_ASC" ? timeA - timeB : timeB - timeA;
    });

    return filtered;
  }, [data, quickSearch, sortBy]);

  const hasFilters =
    typeFilter !== "ALL" ||
    currencyFilter !== "ALL" ||
    walletFilter !== "ALL" ||
    Boolean(fromDate) ||
    Boolean(toDate) ||
    Boolean(quickSearch) ||
    sortBy !== "DATE_DESC";

  return (
    <div className="space-y-5">
      <PageHeader
        title="Transaction History"
        description="Filter, inspect, and audit completed deposits, withdrawals, and wallet transfers."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={fetchTransactions}
            disabled={loading}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        }
      />

      {/* Server-side Filters & Current-Page Quick Tools */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1">
              <Label className="text-[11px]">Type</Label>
              <Select
                value={typeFilter}
                onValueChange={(v) => {
                  setTypeFilter(v);
                  setPage(0);
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Types</SelectItem>
                  <SelectItem value="DEPOSIT">Deposit</SelectItem>
                  <SelectItem value="WITHDRAWAL">Withdrawal</SelectItem>
                  <SelectItem value="TRANSFER">Transfer</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-[11px]">Currency</Label>
              <Select
                value={currencyFilter}
                onValueChange={(v) => {
                  setCurrencyFilter(v);
                  setPage(0);
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Currencies</SelectItem>
                  {SUPPORTED_CURRENCIES.map((c) => (
                    <SelectItem key={c.code} value={c.code}>
                      {c.code}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-[11px]">Wallet</Label>
              <Select
                value={walletFilter}
                onValueChange={(v) => {
                  setWalletFilter(v);
                  setPage(0);
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Wallets</SelectItem>
                  {wallets.map((w) => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.currency} ({w.id.slice(0, 8)}…)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="fromDate" className="text-[11px]">
                From Date
              </Label>
              <Input
                id="fromDate"
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setPage(0);
                }}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="toDate" className="text-[11px]">
                To Date
              </Label>
              <Input
                id="toDate"
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setPage(0);
                }}
              />
            </div>
          </div>

          <div className="flex flex-col gap-3 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:flex-1 sm:max-w-md">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted" />
              <Input
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder="Search current page by ID, wallet, or note…"
                className="pl-8"
                aria-label="Search current page transactions"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
              <div className="flex items-center gap-2">
                <Label
                  htmlFor="sortBy"
                  className="text-[11px] text-secondary whitespace-nowrap"
                >
                  Sort page:
                </Label>
                <Select
                  value={sortBy}
                  onValueChange={(v) => setSortBy(v as PageSortOption)}
                >
                  <SelectTrigger id="sortBy" className="h-8 w-36 text-xs sm:w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="DATE_DESC">Newest first</SelectItem>
                    <SelectItem value="DATE_ASC">Oldest first</SelectItem>
                    <SelectItem value="AMOUNT_DESC">Highest amount</SelectItem>
                    <SelectItem value="AMOUNT_ASC">Lowest amount</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {hasFilters && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={resetFilters}
                  className="h-8 text-xs text-secondary"
                >
                  <X className="h-3.5 w-3.5" />
                  Clear
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {error && <ErrorState message={error} onRetry={fetchTransactions} />}

      {/* Activity Feed */}
      <Card className="overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle>
            Activity Feed{" "}
            {data ? `(${data.totalElements.toLocaleString()})` : ""}
          </CardTitle>
          {data && data.totalPages > 0 && (
            <span className="shrink-0 whitespace-nowrap text-xs text-secondary">
              Page {data.page + 1} of {data.totalPages}
            </span>
          )}
        </CardHeader>
        <CardContent className="p-0">
          <TransactionActivityFeed
            transactions={visibleRows}
            currentUserId={user?.userId}
            loading={loading}
            groupByDate={sortBy === "DATE_DESC" || sortBy === "DATE_ASC"}
            onSelect={handleOpenDetail}
          />
        </CardContent>
      </Card>

      {/* Pagination */}
      {data && data.totalPages > 1 && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-secondary">
            Showing {visibleRows.length} of {data.totalElements} records
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={data.first || loading}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={data.last || loading}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}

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

export default function TransactionsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-12 w-64" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      }
    >
      <TransactionsContent />
    </Suspense>
  );
}
