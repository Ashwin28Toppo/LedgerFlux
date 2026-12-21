"use client";

import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  History,
} from "lucide-react";
import { MoneyDisplay } from "@/components/finance/MoneyDisplay";
import { StatusBadge } from "@/components/finance/StatusBadge";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { TransactionHistoryResponse } from "@/lib/types/api";
import { cn, formatDateTime, truncateUuid } from "@/lib/utils";

interface TransactionTableProps {
  transactions: TransactionHistoryResponse[];
  currentUserId?: string;
  loading?: boolean;
  onSelect?: (tx: TransactionHistoryResponse) => void;
}

export function TransactionTable({
  transactions,
  currentUserId,
  loading = false,
  onSelect,
}: TransactionTableProps) {
  if (loading) {
    return (
      <div className="space-y-2.5 p-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-11 w-full rounded-lg" />
        ))}
      </div>
    );
  }

  if (transactions.length === 0) {
    return (
      <EmptyState
        icon={History}
        title="No transactions found"
        description="Completed deposits, withdrawals, and transfers matching your criteria will appear here."
        className="m-4"
      />
    );
  }

  return (
    <>
      {/* Mobile Card List (< sm) */}
      <div className="divide-y divide-border sm:hidden">
        {transactions.map((tx) => {
          const isIncomingTransfer =
            tx.transactionType === "TRANSFER" &&
            currentUserId &&
            tx.targetUserId === currentUserId &&
            tx.sourceUserId !== currentUserId;
          const isDeposit = tx.transactionType === "DEPOSIT";
          const isCredit = isDeposit || isIncomingTransfer;
          const sign = isCredit ? "plus" : "minus";

          return (
            <div
              key={tx.transactionId}
              onClick={onSelect ? () => onSelect(tx) : undefined}
              role={onSelect ? "button" : undefined}
              tabIndex={onSelect ? 0 : undefined}
              onKeyDown={
                onSelect
                  ? (e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelect(tx);
                      }
                    }
                  : undefined
              }
              className={cn(
                "flex items-center justify-between gap-3 px-4 py-3.5 transition-colors",
                onSelect && "cursor-pointer hover:bg-subtle/50 active:bg-subtle"
              )}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-subtle/60">
                  {tx.transactionType === "DEPOSIT" ? (
                    <ArrowDownLeft className="h-4 w-4 text-emerald" />
                  ) : tx.transactionType === "WITHDRAWAL" ? (
                    <ArrowUpRight className="h-4 w-4 text-[#dc2626] dark:text-[#f87171]" />
                  ) : (
                    <ArrowLeftRight className="h-4 w-4 text-secondary" />
                  )}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-primary">
                      {tx.transactionType}
                    </span>
                    <span className="font-mono text-[10px] text-muted">
                      {truncateUuid(tx.transactionId, 4)}
                    </span>
                  </div>
                  <p className="truncate text-[11px] text-secondary">
                    {tx.description || formatDateTime(tx.occurredAt || tx.createdAt)}
                  </p>
                </div>
              </div>

              <div className="text-right shrink-0 space-y-1">
                <p
                  className={cn(
                    "text-xs font-semibold tabular-nums",
                    isCredit ? "text-emerald" : "text-primary"
                  )}
                >
                  <MoneyDisplay
                    amount={tx.amount}
                    currency={tx.currency}
                    sign={sign}
                  />
                </p>
                <StatusBadge status={tx.status} />
              </div>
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
              <TableHead>Reference</TableHead>
              <TableHead className="hidden md:table-cell">Description</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {transactions.map((tx) => {
              const isIncomingTransfer =
                tx.transactionType === "TRANSFER" &&
                currentUserId &&
                tx.targetUserId === currentUserId &&
                tx.sourceUserId !== currentUserId;
              const isDeposit = tx.transactionType === "DEPOSIT";
              const isCredit = isDeposit || isIncomingTransfer;
              const sign = isCredit ? "plus" : "minus";

              return (
                <TableRow
                  key={tx.transactionId}
                  onClick={onSelect ? () => onSelect(tx) : undefined}
                  tabIndex={onSelect ? 0 : undefined}
                  onKeyDown={
                    onSelect
                      ? (e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onSelect(tx);
                          }
                        }
                      : undefined
                  }
                  className={
                    onSelect
                      ? "cursor-pointer transition-colors hover:bg-subtle/60 focus-visible:outline-none focus-visible:bg-subtle/70"
                      : undefined
                  }
                >
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-subtle/60">
                        {tx.transactionType === "DEPOSIT" ? (
                          <ArrowDownLeft className="h-3.5 w-3.5 text-emerald" />
                        ) : tx.transactionType === "WITHDRAWAL" ? (
                          <ArrowUpRight className="h-3.5 w-3.5 text-[#dc2626] dark:text-[#f87171]" />
                        ) : (
                          <ArrowLeftRight className="h-3.5 w-3.5 text-secondary" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <span className="block text-xs font-medium text-primary">
                          {tx.transactionType}
                        </span>
                        {tx.transactionType === "TRANSFER" && (
                          <span className="block text-[10px] text-secondary">
                            {isIncomingTransfer ? "Incoming" : "Outgoing"}
                          </span>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-secondary">
                    {truncateUuid(tx.transactionId, 6)}
                  </TableCell>
                  <TableCell className="hidden max-w-[240px] truncate text-xs text-secondary md:table-cell">
                    {tx.description || "—"}
                  </TableCell>
                  <TableCell className="text-xs text-secondary whitespace-nowrap">
                    {formatDateTime(tx.occurredAt || tx.createdAt)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={tx.status} />
                  </TableCell>
                  <TableCell
                    className={`text-right text-sm font-semibold whitespace-nowrap tabular-nums ${
                      isCredit ? "text-emerald" : "text-primary"
                    }`}
                  >
                    <MoneyDisplay
                      amount={tx.amount}
                      currency={tx.currency}
                      sign={sign}
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
