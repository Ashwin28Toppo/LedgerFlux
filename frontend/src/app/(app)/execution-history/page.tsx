"use client";

import { useCallback, useEffect, useState } from "react";
import { ClipboardList, RefreshCw } from "lucide-react";
import { paymentExecutionApi, toApiError } from "@/lib/api-client";
import type {
  ExecutionAttemptStatus,
  PaymentExecutionResponse,
} from "@/lib/types/api";
import { formatDateTime, truncateUuid } from "@/lib/utils";
import { MoneyDisplay } from "@/components/finance/MoneyDisplay";
import { PaymentStatusBadge } from "@/components/finance/PaymentStatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-primary">
            Execution History
          </h1>
          <p className="text-xs text-secondary">
            Individual execution attempts for scheduled transfers and recurring
            payments.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select
            value={statusFilter}
            onValueChange={(v) =>
              setStatusFilter(v as ExecutionAttemptStatus | "ALL")
            }
          >
            <SelectTrigger className="w-40">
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
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium">
            Payment Occurrences ({totalElements})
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
              <ClipboardList className="mb-2 h-8 w-8 text-secondary" />
              <p className="text-sm font-medium text-primary">
                No execution attempts found
              </p>
              <p className="mt-1 text-xs text-secondary">
                Scheduled and recurring payment runs will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Type</TableHead>
                    <TableHead>Scheduled For</TableHead>
                    <TableHead>Executed At</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Reference / Failure Reason</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="text-xs">
                        <Badge variant="neutral">
                          {item.paymentKind === "RECURRING_PAYMENT"
                            ? `Recurring #${item.occurrenceNumber}`
                            : "Scheduled"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs whitespace-nowrap">
                        {formatDateTime(item.scheduledFor)}
                      </TableCell>
                      <TableCell className="text-xs whitespace-nowrap">
                        {item.executedAt
                          ? formatDateTime(item.executedAt)
                          : "—"}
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
                      <TableCell className="max-w-xs text-xs">
                        {item.failureReason ? (
                          <span className="text-destructive">
                            {item.failureReason}
                          </span>
                        ) : item.ledgerTransactionId ? (
                          <span className="font-mono text-secondary">
                            Tx: {truncateUuid(item.ledgerTransactionId)}
                          </span>
                        ) : (
                          <span className="text-secondary">—</span>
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
                      onClick={() => load(page - 1, statusFilter)}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page + 1 >= totalPages}
                      onClick={() => load(page + 1, statusFilter)}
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
    </div>
  );
}
