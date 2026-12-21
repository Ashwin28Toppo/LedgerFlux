"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Plus,
  RefreshCw,
  Repeat,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { ConfirmationDialog } from "@/components/finance/ConfirmationDialog";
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
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { recurringPaymentApi, toApiError } from "@/lib/api-client";
import type { RecurringScheduleResponse } from "@/lib/types/api";
import { formatDateTime, truncateUuid } from "@/lib/utils";

export default function RecurringPaymentsPage() {
  const [items, setItems] = useState<RecurringScheduleResponse[]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedItem, setSelectedItem] =
    useState<RecurringScheduleResponse | null>(null);
  const [cancelTarget, setCancelTarget] =
    useState<RecurringScheduleResponse | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async (targetPage: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await recurringPaymentApi.list(targetPage, 20);
      setItems(res.content);
      setPage(res.page);
      setTotalPages(res.totalPages);
      setTotalElements(res.totalElements);
    } catch (err) {
      setError(toApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    recurringPaymentApi
      .list(0, 20)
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
  }, []);

  const stats = useMemo(() => {
    return {
      active: items.filter((i) => i.status === "ACTIVE").length,
      completed: items.filter((i) => i.status === "COMPLETED").length,
      cancelled: items.filter((i) => i.status === "CANCELLED").length,
    };
  }, [items]);

  async function handleConfirmCancel() {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      const updated = await recurringPaymentApi.cancel(cancelTarget.id);
      setItems((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      if (selectedItem?.id === updated.id) {
        setSelectedItem(updated);
      }
      toast.success("Recurring payment schedule cancelled");
      setCancelTarget(null);
    } catch (err) {
      toast.error(toApiError(err).message);
    } finally {
      setCancelling(false);
    }
  }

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
        title="Recurring Payments"
        description="Automated daily, weekly, and monthly wallet-to-wallet payment schedules."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => load(page)}
              disabled={loading}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
            <Button asChild size="sm">
              <Link href="/recurring-payments/new">
                <Plus className="h-3.5 w-3.5" />
                New Recurring Payment
              </Link>
            </Button>
          </>
        }
      />

      {error && <ErrorState message={error} onRetry={() => load(page)} />}

      {!loading && !error && (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Active Schedules"
            value={stats.active}
            sublabel="Currently running (on page)"
            icon={Repeat}
            tone="positive"
          />
          <StatCard
            label="Completed"
            value={stats.completed}
            sublabel="Reached end date (on page)"
            icon={CheckCircle2}
          />
          <StatCard
            label="Cancelled"
            value={stats.cancelled}
            sublabel="Stopped by user (on page)"
            icon={XCircle}
          />
        </div>
      )}

      <Card className="overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle>Recurring Schedules ({totalElements})</CardTitle>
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
              icon={Repeat}
              title="No recurring schedules configured"
              description="Create a daily, weekly, or monthly recurring transfer to automate regular payments."
              action={
                <Button asChild size="sm">
                  <Link href="/recurring-payments/new">
                    <Plus className="h-3.5 w-3.5" />
                    New Recurring Payment
                  </Link>
                </Button>
              }
              className="m-4"
            />
          ) : (
            <>
              {/* Mobile Card List (< sm) */}
              <div className="divide-y divide-border sm:hidden">
                {items.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => setSelectedItem(item)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedItem(item);
                      }
                    }}
                    className="space-y-2.5 px-4 py-3.5 transition-colors hover:bg-subtle/50"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                            item.status === "ACTIVE"
                              ? "border-emerald/25 bg-emerald-soft text-emerald"
                              : "border-border bg-subtle/70 text-secondary"
                          }`}
                        >
                          <Repeat className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <Badge variant="neutral">{item.frequency}</Badge>
                            <span className="text-[10px] text-secondary tabular-nums">
                              {item.occurrenceCount} runs
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-secondary">
                            Next:{" "}
                            {item.nextExecutionAt
                              ? formatDateTime(item.nextExecutionAt)
                              : "—"}
                          </p>
                        </div>
                      </div>
                      <p className="shrink-0 text-sm font-semibold text-primary tabular-nums">
                        <MoneyDisplay
                          amount={item.amount}
                          currency={item.currency}
                        />
                      </p>
                    </div>

                    <div
                      className="flex items-center justify-between gap-2 pt-0.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center gap-2">
                        <StatusBadge status={item.status} />
                        <span className="font-mono text-[10px] text-muted">
                          To {truncateUuid(item.targetWalletId, 4)}
                        </span>
                      </div>
                      {item.status === "ACTIVE" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs text-[#dc2626] hover:text-[#b91c1c]"
                          onClick={() => setCancelTarget(item)}
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Cancel
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop/Tablet Table (>= sm) */}
              <div className="hidden sm:block">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Frequency</TableHead>
                      <TableHead>Recipient Wallet</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Next Execution</TableHead>
                      <TableHead className="hidden lg:table-cell">
                        End Date
                      </TableHead>
                      <TableHead className="hidden md:table-cell">Runs</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((item) => (
                      <TableRow
                        key={item.id}
                        onClick={() => setSelectedItem(item)}
                        className="cursor-pointer transition-colors hover:bg-subtle/60"
                      >
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border ${
                                item.status === "ACTIVE"
                                  ? "border-emerald/25 bg-emerald-soft text-emerald"
                                  : "border-border bg-subtle/60 text-secondary"
                              }`}
                            >
                              <Repeat className="h-3.5 w-3.5" />
                            </span>
                            <Badge variant="neutral">{item.frequency}</Badge>
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-xs text-secondary">
                          {truncateUuid(item.targetWalletId, 6)}
                        </TableCell>
                        <TableCell className="text-sm font-semibold text-primary whitespace-nowrap tabular-nums">
                          <MoneyDisplay
                            amount={item.amount}
                            currency={item.currency}
                          />
                        </TableCell>
                        <TableCell className="text-xs text-secondary whitespace-nowrap">
                          {item.nextExecutionAt
                            ? formatDateTime(item.nextExecutionAt)
                            : "—"}
                        </TableCell>
                        <TableCell className="hidden text-xs text-secondary whitespace-nowrap lg:table-cell">
                          {item.endAt ? formatDateTime(item.endAt) : "No end date"}
                        </TableCell>
                        <TableCell className="hidden text-xs text-secondary tabular-nums md:table-cell">
                          {item.occurrenceCount}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={item.status} />
                        </TableCell>
                        <TableCell
                          className="text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {item.status === "ACTIVE" ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 text-xs text-[#dc2626] hover:text-[#b91c1c]"
                              onClick={() => setCancelTarget(item)}
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Cancel
                            </Button>
                          ) : (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 text-xs text-secondary"
                              onClick={() => setSelectedItem(item)}
                            >
                              Details
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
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
              onClick={() => load(page - 1)}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page + 1 >= totalPages || loading}
              onClick={() => load(page + 1)}
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}

      {/* Details Modal */}
      <Dialog
        open={Boolean(selectedItem)}
        onOpenChange={(open) => {
          if (!open) setSelectedItem(null);
        }}
      >
        <DialogContent className="max-w-lg">
          {selectedItem && (
            <>
              <DialogHeader>
                <div className="flex items-center justify-between pr-6">
                  <DialogTitle>Recurring Schedule Details</DialogTitle>
                  <StatusBadge status={selectedItem.status} />
                </div>
                <DialogDescription>
                  {selectedItem.frequency} schedule ·{" "}
                  {selectedItem.occurrenceCount} materialized{" "}
                  {selectedItem.occurrenceCount === 1
                    ? "occurrence"
                    : "occurrences"}
                </DialogDescription>
              </DialogHeader>

              <div className="mt-3 rounded-lg border border-border bg-subtle/40 px-4 py-3 text-center">
                <p className="text-[11px] font-medium uppercase tracking-wider text-secondary">
                  Recurring Amount
                </p>
                <p className="mt-1 text-2xl font-semibold text-primary">
                  <MoneyDisplay
                    amount={selectedItem.amount}
                    currency={selectedItem.currency}
                  />
                </p>
              </div>

              <div className="mt-3 divide-y divide-border rounded-lg border border-border text-xs">
                {[
                  {
                    label: "Schedule ID",
                    value: selectedItem.id,
                    mono: true,
                    copy: true,
                  },
                  {
                    label: "Source Wallet",
                    value: selectedItem.sourceWalletId,
                    mono: true,
                    copy: true,
                  },
                  {
                    label: "Recipient Wallet",
                    value: selectedItem.targetWalletId,
                    mono: true,
                    copy: true,
                  },
                  {
                    label: "Start Date",
                    value: formatDateTime(selectedItem.startAt),
                  },
                  {
                    label: "End Date",
                    value: selectedItem.endAt
                      ? formatDateTime(selectedItem.endAt)
                      : "No end date",
                  },
                  {
                    label: "Next Execution",
                    value: selectedItem.nextExecutionAt
                      ? formatDateTime(selectedItem.nextExecutionAt)
                      : "—",
                  },
                  {
                    label: "Last Execution",
                    value: selectedItem.lastExecutionAt
                      ? formatDateTime(selectedItem.lastExecutionAt)
                      : "—",
                  },
                  {
                    label: "Description",
                    value: selectedItem.description || "—",
                  },
                  ...(selectedItem.cancelledAt
                    ? [
                        {
                          label: "Cancelled At",
                          value: formatDateTime(selectedItem.cancelledAt),
                        },
                      ]
                    : []),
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

              {selectedItem.status === "ACTIVE" && (
                <div className="mt-4 flex justify-end">
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => setCancelTarget(selectedItem)}
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Cancel Recurring Schedule
                  </Button>
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => {
          if (!open && !cancelling) setCancelTarget(null);
        }}
        title="Cancel Recurring Schedule"
        description="Future occurrences of this recurring payment will stop immediately."
        details={
          cancelTarget
            ? [
                { label: "Frequency", value: cancelTarget.frequency },
                {
                  label: "Amount",
                  value: `${cancelTarget.amount} ${cancelTarget.currency}`,
                },
                {
                  label: "Recipient Wallet",
                  value: cancelTarget.targetWalletId,
                  mono: true,
                },
              ]
            : []
        }
        confirmLabel="Cancel Schedule"
        onConfirm={handleConfirmCancel}
        loading={cancelling}
      />
    </div>
  );
}
