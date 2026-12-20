"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, RefreshCw, Search, X } from "lucide-react";
import { TransactionDetailDialog } from "@/components/finance/TransactionDetailDialog";
import { TransactionTable } from "@/components/finance/TransactionTable";
import { useCurrentUser } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { LedgerFluxApiError, transactionApi, walletApi } from "@/lib/api-client";
import { SUPPORTED_CURRENCIES } from "@/lib/money";
import type {
  PagedTransactionResponse,
  TransactionHistoryResponse,
  TransactionType,
  WalletResponse,
} from "@/lib/types/api";

const PAGE_SIZE = 20;

export default function TransactionsPage() {
  const { user } = useCurrentUser();
  const [wallets, setWallets] = useState<WalletResponse[]>([]);
  const [data, setData] = useState<PagedTransactionResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedTx, setSelectedTx] =
    useState<TransactionHistoryResponse | null>(null);

  // Backend-supported filter state
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [currencyFilter, setCurrencyFilter] = useState<string>("ALL");
  const [walletFilter, setWalletFilter] = useState<string>("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(0);

  // Client-side quick search on the current page
  const [quickSearch, setQuickSearch] = useState("");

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
        from: fromDate ? new Date(`${fromDate}T00:00:00.000Z`).toISOString() : undefined,
        to: toDate ? new Date(`${toDate}T23:59:59.999Z`).toISOString() : undefined,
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
    setPage(0);
  };

  const filteredRows = useMemo(() => {
    const rows = data?.content ?? [];
    const q = quickSearch.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (tx) =>
        tx.transactionId.toLowerCase().includes(q) ||
        (tx.description?.toLowerCase().includes(q) ?? false) ||
        (tx.sourceWalletId?.toLowerCase().includes(q) ?? false) ||
        (tx.targetWalletId?.toLowerCase().includes(q) ?? false)
    );
  }, [data, quickSearch]);

  const hasFilters =
    typeFilter !== "ALL" ||
    currencyFilter !== "ALL" ||
    walletFilter !== "ALL" ||
    Boolean(fromDate) ||
    Boolean(toDate) ||
    Boolean(quickSearch);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-primary">
            Transaction History
          </h2>
          <p className="text-xs text-secondary mt-0.5">
            Filter and inspect your completed deposits, withdrawals, and transfers
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchTransactions}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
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

            <div className="space-y-1">
              <Label htmlFor="quickSearch" className="text-[11px]">
                Filter Current Page
              </Label>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-secondary" />
                <Input
                  id="quickSearch"
                  type="text"
                  placeholder="ID or description"
                  value={quickSearch}
                  onChange={(e) => setQuickSearch(e.target.value)}
                  className="pl-8"
                />
              </div>
            </div>
          </div>

          {hasFilters && (
            <div className="mt-3 flex justify-end">
              <Button variant="ghost" size="sm" onClick={resetFilters}>
                <X className="h-3.5 w-3.5" />
                Clear Filters
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {error && (
        <div className="flex items-center justify-between rounded-md border border-[#dc2626]/30 bg-[#fee2e2]/60 px-4 py-3 text-xs text-[#b91c1c] dark:bg-[#dc2626]/10 dark:text-[#f87171]">
          <span>{error}</span>
          <Button variant="outline" size="sm" onClick={fetchTransactions}>
            Retry
          </Button>
        </div>
      )}

      {/* Results Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle>
            {data ? `${data.totalElements} Total Transactions` : "Transactions"}
          </CardTitle>
          {data && data.totalPages > 0 && (
            <span className="text-xs text-secondary tabular-nums">
              Page {data.page + 1} of {data.totalPages}
            </span>
          )}
        </CardHeader>

        <TransactionTable
          transactions={filteredRows}
          currentUserId={user?.userId}
          loading={loading}
          onSelect={handleOpenDetail}
        />

        {data && data.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-border px-4 py-3">
            <p className="text-xs text-secondary">
              Showing {filteredRows.length} of {data.totalElements} records
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={data.first || loading}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={data.last || loading}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      <TransactionDetailDialog
        transaction={selectedTx}
        open={Boolean(selectedTx)}
        onOpenChange={(open) => !open && setSelectedTx(null)}
      />
    </div>
  );
}
