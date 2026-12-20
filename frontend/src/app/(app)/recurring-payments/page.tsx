"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus, RefreshCw, Repeat, XCircle } from "lucide-react";
import { toast } from "sonner";
import { recurringPaymentApi, toApiError } from "@/lib/api-client";
import type { RecurringScheduleResponse } from "@/lib/types/api";
import { formatDateTime, truncateUuid } from "@/lib/utils";
import { ConfirmationDialog } from "@/components/finance/ConfirmationDialog";
import { MoneyDisplay } from "@/components/finance/MoneyDisplay";
import { PaymentStatusBadge } from "@/components/finance/PaymentStatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function RecurringPaymentsPage() {
  const [items, setItems] = useState<RecurringScheduleResponse[]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

  async function handleConfirmCancel() {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      const updated = await recurringPaymentApi.cancel(cancelTarget.id);
      setItems((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      toast.success("Recurring payment schedule cancelled");
      setCancelTarget(null);
    } catch (err) {
      toast.error(toApiError(err).message);
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-primary">
            Recurring Payments
          </h1>
          <p className="text-xs text-secondary">
            Automated daily, weekly, and monthly wallet-to-wallet transfers.
          </p>
        </div>
        <div className="flex items-center gap-2">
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
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium">
            Recurring Schedules ({totalElements})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : error ? (
            <div className="rounded-md border border-destructive/30 bg-destructive/5 p-4 text-xs text-destructive">
              {error}
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <Repeat className="mb-2 h-8 w-8 text-secondary" />
              <p className="text-sm font-medium text-primary">
                No recurring schedules configured
              </p>
              <p className="mt-1 text-xs text-secondary">
                Create a daily, weekly, or monthly recurring transfer.
              </p>
              <Button asChild size="sm" className="mt-4">
                <Link href="/recurring-payments/new">
                  Create Recurring Payment
                </Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Frequency</TableHead>
                    <TableHead>Recipient Wallet</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Next Execution</TableHead>
                    <TableHead>Runs</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <Badge variant="neutral">{item.frequency}</Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {truncateUuid(item.targetWalletId)}
                      </TableCell>
                      <TableCell className="text-xs">
                        <MoneyDisplay
                          amount={item.amount}
                          currency={item.currency}
                          showCurrencyCode
                        />
                      </TableCell>
                      <TableCell className="text-xs whitespace-nowrap">
                        {item.nextExecutionAt
                          ? formatDateTime(item.nextExecutionAt)
                          : "—"}
                      </TableCell>
                      <TableCell className="text-xs tabular-nums">
                        {item.occurrenceCount}
                      </TableCell>
                      <TableCell>
                        <PaymentStatusBadge status={item.status} />
                      </TableCell>
                      <TableCell className="text-right">
                        {item.status === "ACTIVE" ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setCancelTarget(item)}
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Cancel
                          </Button>
                        ) : (
                          <span className="text-xs text-secondary">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {totalPages > 1 && (
                <div className="flex items-center justify-between text-xs text-secondary">
                  <span>
                    Page {page + 1} of {totalPages}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page === 0}
                      onClick={() => load(page - 1)}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page + 1 >= totalPages}
                      onClick={() => load(page + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmationDialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => !open && setCancelTarget(null)}
        title="Cancel Recurring Payment"
        description="Are you sure you want to cancel this recurring payment schedule? Future occurrences will not be generated."
        confirmLabel="Confirm Cancellation"
        loading={cancelling}
        onConfirm={handleConfirmCancel}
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
      />
    </div>
  );
}
