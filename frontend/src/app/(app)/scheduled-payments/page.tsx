"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CalendarClock, Plus, RefreshCw, XCircle } from "lucide-react";
import { toast } from "sonner";
import { scheduledPaymentApi, toApiError } from "@/lib/api-client";
import type { ScheduledTransferResponse } from "@/lib/types/api";
import { formatDateTime, truncateUuid } from "@/lib/utils";
import { ConfirmationDialog } from "@/components/finance/ConfirmationDialog";
import { MoneyDisplay } from "@/components/finance/MoneyDisplay";
import { PaymentStatusBadge } from "@/components/finance/PaymentStatusBadge";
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

export default function ScheduledPaymentsPage() {
  const [items, setItems] = useState<ScheduledTransferResponse[]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [cancelTarget, setCancelTarget] =
    useState<ScheduledTransferResponse | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async (targetPage: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await scheduledPaymentApi.list(targetPage, 20);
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
    scheduledPaymentApi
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
      const updated = await scheduledPaymentApi.cancel(cancelTarget.id);
      setItems((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      toast.success("Scheduled transfer cancelled");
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
            Scheduled Transfers
          </h1>
          <p className="text-xs text-secondary">
            One-time transfers scheduled for future execution. Balances are
            checked at execution time.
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
            <Link href="/scheduled-payments/new">
              <Plus className="h-3.5 w-3.5" />
              Schedule Transfer
            </Link>
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <CardTitle className="text-sm font-medium">
            All Scheduled Transfers ({totalElements})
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
              <CalendarClock className="mb-2 h-8 w-8 text-secondary" />
              <p className="text-sm font-medium text-primary">
                No scheduled transfers yet
              </p>
              <p className="mt-1 text-xs text-secondary">
                Schedule a future wallet-to-wallet transfer to see it here.
              </p>
              <Button asChild size="sm" className="mt-4">
                <Link href="/scheduled-payments/new">Schedule Transfer</Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Scheduled For</TableHead>
                    <TableHead>Recipient Wallet</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Details</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="text-xs whitespace-nowrap">
                        {formatDateTime(item.scheduledAt)}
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
                      <TableCell>
                        <PaymentStatusBadge status={item.status} />
                      </TableCell>
                      <TableCell className="max-w-xs text-xs text-secondary">
                        {item.failureReason ? (
                          <span className="text-destructive">
                            {item.failureReason}
                          </span>
                        ) : item.description ? (
                          item.description
                        ) : item.ledgerTransactionId ? (
                          <span className="font-mono">
                            Tx: {truncateUuid(item.ledgerTransactionId)}
                          </span>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {item.status === "SCHEDULED" ? (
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
        title="Cancel Scheduled Transfer"
        description="Are you sure you want to cancel this pending scheduled transfer? Cancelled transfers will never execute."
        confirmLabel="Confirm Cancellation"
        loading={cancelling}
        onConfirm={handleConfirmCancel}
        details={
          cancelTarget
            ? [
                {
                  label: "Scheduled For",
                  value: formatDateTime(cancelTarget.scheduledAt),
                },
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
