"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Copy,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { MoneyDisplay } from "@/components/finance/MoneyDisplay";
import { StatCard } from "@/components/finance/StatCard";
import { StatusBadge } from "@/components/finance/StatusBadge";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { paymentExecutionApi, toApiError } from "@/lib/api-client";
import type {
  ExecutionAttemptStatus,
  PaymentExecutionResponse,
} from "@/lib/types/api";
import { formatDateTime, truncateUuid } from "@/lib/utils";

export default function ExecutionHistoryPage() {
  const [items, setItems] = useState<PaymentExecutionResponse[]>([]);
  const [statusFilter, setStatusFilter] = useState<
    ExecutionAttemptStatus | "ALL"
  >("ALL");
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedAttempt, setSelectedAttempt] =
    useState<PaymentExecutionResponse | null>(null);

  const load = useCallback(
    async (
      targetPage: number,
      targetStatus: ExecutionAttemptStatus | "ALL"
    ) => {
      setLoading(true);
      setError(null);
      try {
        const res = await paymentExecutionApi.list({
          page: targetPage,
          size: 20,
          status: targetStatus === "ALL" ? undefined : targetStatus,
        });
        setItems(res.content);
        setPage(res.page);
        setTotalPages(res.totalPages);
        setTotalElements(res.totalElements);
      } catch (err) {
        setError(toApiError(err).message);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    let active = true;
    paymentExecutionApi
      .list({
        page: 0,
        size: 20,
        status: statusFilter === "ALL" ? undefined : statusFilter,
      })
      .then((res) => {
        if (!active) return;
        setItems(res.content);
        setPage(res.page);
        setTotalPages(res.totalPages);
        setTotalElements(res.totalElements);
      })
      .catch((err) => {
        if (active) setError(toApiError(err).message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [statusFilter]);

  const stats = useMemo(() => {
    return {
      completed: items.filter((i) => i.status === "COMPLETED").length,
      failed: items.filter((i) => i.status === "FAILED").length,
    };
  }, [items]);

  async function copyText(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied`);
    } catch {
      toast.error(`Failed to copy ${label}`);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Execution History"
        description="Audit individual execution attempts for scheduled transfers and recurring payments."
        actions={
          <>
            <Select
              value={statusFilter}
              onValueChange={(v) =>
                setStatusFilter(v as ExecutionAttemptStatus | "ALL")
              }
            >
              <SelectTrigger
                className="h-8 w-40 text-xs"
                aria-label="Filter execution status"
              >
                <SelectValue placeholder="Filter status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Statuses</SelectItem>
                <SelectItem value="COMPLETED">Completed</SelectItem>
                <SelectItem value="FAILED">Failed</SelectItem>
                <SelectItem value="SCHEDULED">Scheduled</SelectItem>
                <SelectItem value="PROCESSING">Processing</SelectItem>
                <SelectItem value="CANCELLED">Cancelled</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="sm"
              onClick={() => load(page, statusFilter)}
              disabled={loading}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
          </>
        }
      />

      {error && (
        <ErrorState
          message={error}
          onRetry={() => load(page, statusFilter)}
        />
      )}

      {!loading && !error && (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Matching Attempts"
            value={totalElements}
            sublabel="Total execution records"
            icon={ClipboardList}
          />
          <StatCard
            label="Completed"
            value={stats.completed}
            sublabel="Succeeded on current page"
            icon={CheckCircle2}
            tone="positive"
          />
          <StatCard
            label="Failed"
            value={stats.failed}
            sublabel="Requires attention (on page)"
            icon={AlertTriangle}
            tone={stats.failed > 0 ? "negative" : "default"}
          />
        </div>
      )}

      <Card className="overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle>Payment Occurrences ({totalElements})</CardTitle>
          {totalPages > 0 && (
            <span className="shrink-0 whitespace-nowrap text-xs text-secondary">
              Page {page + 1} of {totalPages}
            </span>
          )}
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-2.5 p-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full rounded-lg" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="No execution attempts found"
              description="Execution records will appear here once scheduled or recurring payments are due."
              className="m-4"
            />
          ) : (
            <>
              {/* Mobile Card List (< sm) */}
              <div className="divide-y divide-border sm:hidden">
                {items.map((item) => {
                  const isFailed = item.status === "FAILED";
                  return (
                    <div
                      key={item.id}
                      onClick={() => setSelectedAttempt(item)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedAttempt(item);
                        }
                      }}
                      className={
                        isFailed
                          ? "space-y-2 bg-[#fee2e2]/20 px-4 py-3.5 transition-colors hover:bg-[#fee2e2]/35 dark:bg-[#dc2626]/5"
                          : "space-y-2 px-4 py-3.5 transition-colors hover:bg-subtle/50"
                      }
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <Badge variant="neutral">
                            {item.paymentKind === "RECURRING_PAYMENT"
                              ? `Recurring #${item.occurrenceNumber}`
                              : "Scheduled"}
                          </Badge>
                          <p className="text-[11px] text-secondary">
                            {formatDateTime(item.scheduledFor)}
                          </p>
                        </div>
                        <div className="text-right shrink-0 space-y-1">
                          <p className="text-sm font-semibold text-primary tabular-nums">
                            <MoneyDisplay
                              amount={item.amount}
                              currency={item.currency}
                            />
                          </p>
                          <StatusBadge status={item.status} />
                        </div>
                      </div>

                      {isFailed && (
                        <p className="rounded-md border border-[#dc2626]/20 bg-[#fee2e2]/40 px-2.5 py-1.5 text-[11px] font-medium text-[#dc2626] dark:bg-[#dc2626]/10 dark:text-[#f87171]">
                          {item.failureReason ||
                            "This payment attempt could not be completed."}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Desktop/Tablet Table (>= sm) */}
              <div className="hidden sm:block">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Type</TableHead>
                      <TableHead>Scheduled For</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="hidden md:table-cell">
                        Outcome
                      </TableHead>
                      <TableHead className="text-right">Details</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((item) => {
                      const isFailed = item.status === "FAILED";
                      return (
                        <TableRow
                          key={item.id}
                          onClick={() => setSelectedAttempt(item)}
                          className={
                            isFailed
                              ? "cursor-pointer bg-[#fee2e2]/20 hover:bg-[#fee2e2]/35 dark:bg-[#dc2626]/5 dark:hover:bg-[#dc2626]/10"
                              : "cursor-pointer transition-colors hover:bg-subtle/60"
                          }
                        >
                          <TableCell>
                            <Badge variant="neutral">
                              {item.paymentKind === "RECURRING_PAYMENT"
                                ? `Recurring #${item.occurrenceNumber}`
                                : "Scheduled"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-primary whitespace-nowrap">
                            {formatDateTime(item.scheduledFor)}
                          </TableCell>
                          <TableCell className="text-sm font-semibold text-primary whitespace-nowrap tabular-nums">
                            <MoneyDisplay
                              amount={item.amount}
                              currency={item.currency}
                            />
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={item.status} />
                          </TableCell>
                          <TableCell className="hidden max-w-[280px] truncate text-xs md:table-cell">
                            {isFailed ? (
                              <span className="font-medium text-[#dc2626] dark:text-[#f87171]">
                                {item.failureReason ||
                                  "Payment attempt could not be completed"}
                              </span>
                            ) : item.ledgerTransactionId ? (
                              <span className="font-mono text-[11px] text-secondary">
                                Tx {truncateUuid(item.ledgerTransactionId, 6)}
                              </span>
                            ) : (
                              <span className="text-secondary">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 text-xs text-secondary"
                            >
                              Inspect
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-secondary">
          <span>
            Page {page + 1} of {totalPages}
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 0 || loading}
              onClick={() => load(page - 1, statusFilter)}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page + 1 >= totalPages || loading}
              onClick={() => load(page + 1, statusFilter)}
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}

      {/* Attempt Details Modal */}
      <Dialog
        open={Boolean(selectedAttempt)}
        onOpenChange={(open) => {
          if (!open) setSelectedAttempt(null);
        }}
      >
        <DialogContent className="max-w-lg">
          {selectedAttempt && (
            <>
              <DialogHeader>
                <div className="flex items-center justify-between pr-6">
                  <DialogTitle>Execution Attempt Details</DialogTitle>
                  <StatusBadge status={selectedAttempt.status} />
                </div>
                <DialogDescription>
                  {selectedAttempt.paymentKind === "RECURRING_PAYMENT"
                    ? `Recurring Occurrence #${selectedAttempt.occurrenceNumber}`
                    : "One-Time Scheduled Transfer"}{" "}
                  · Attempt count: {selectedAttempt.attemptCount}
                </DialogDescription>
              </DialogHeader>

              <div className="mt-3 rounded-lg border border-border bg-subtle/40 px-4 py-3 text-center">
                <p className="text-[11px] font-medium uppercase tracking-wider text-secondary">
                  Execution Amount
                </p>
                <p className="mt-1 text-2xl font-semibold text-primary">
                  <MoneyDisplay
                    amount={selectedAttempt.amount}
                    currency={selectedAttempt.currency}
                  />
                </p>
              </div>

              {selectedAttempt.status === "FAILED" && (
                <ErrorState
                  message={`${
                    selectedAttempt.failureCode
                      ? `${selectedAttempt.failureCode}: `
                      : ""
                  }${selectedAttempt.failureReason || "Execution failed"}`}
                  className="mt-3"
                />
              )}

              <div className="mt-3 divide-y divide-border rounded-lg border border-border text-xs">
                {[
                  {
                    label: "Attempt ID",
                    value: selectedAttempt.id,
                    mono: true,
                    copy: true,
                  },
                  {
                    label: "Source Wallet",
                    value: selectedAttempt.sourceWalletId,
                    mono: true,
                    copy: true,
                  },
                  {
                    label: "Recipient Wallet",
                    value: selectedAttempt.targetWalletId,
                    mono: true,
                    copy: true,
                  },
                  {
                    label: "Ledger Transaction",
                    value: selectedAttempt.ledgerTransactionId || "None",
                    mono: Boolean(selectedAttempt.ledgerTransactionId),
                    copy: Boolean(selectedAttempt.ledgerTransactionId),
                  },
                  {
                    label: "Scheduled For",
                    value: formatDateTime(selectedAttempt.scheduledFor),
                  },
                  {
                    label: "Executed At",
                    value: selectedAttempt.executedAt
                      ? formatDateTime(selectedAttempt.executedAt)
                      : "—",
                  },
                ].map((row) => (
                  <div
                    key={row.label}
                    className="flex items-start justify-between gap-4 px-3.5 py-2.5"
                  >
                    <span className="text-secondary shrink-0">{row.label}</span>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`text-right text-primary break-all ${
                          row.mono ? "font-mono text-[11px]" : "font-medium"
                        }`}
                      >
                        {row.value}
                      </span>
                      {row.copy && (
                        <button
                          type="button"
                          onClick={() => copyText(row.label, row.value)}
                          className="shrink-0 rounded p-0.5 text-secondary hover:bg-subtle hover:text-primary cursor-pointer"
                          aria-label={`Copy ${row.label}`}
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex justify-end">
                <Button asChild variant="outline" size="sm">
                  <Link
                    href={
                      selectedAttempt.paymentKind === "RECURRING_PAYMENT"
                        ? "/recurring-payments"
                        : "/scheduled-payments"
                    }
                  >
                    View Parent Schedule
                  </Link>
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
