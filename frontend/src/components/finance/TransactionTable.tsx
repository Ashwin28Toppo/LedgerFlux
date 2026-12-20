"use client";

import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight } from "lucide-react";
import { MoneyDisplay } from "@/components/finance/MoneyDisplay";
import { Badge } from "@/components/ui/badge";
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
import { formatDateTime, truncateUuid } from "@/lib/utils";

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
      <div className="space-y-2 p-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    );
  }

  if (transactions.length === 0) {
    return (
      <div className="px-4 py-10 text-center">
        <p className="text-sm font-medium text-primary">No transactions found</p>
        <p className="mt-1 text-xs text-secondary">
          Completed deposits, withdrawals, and transfers will appear here.
        </p>
      </div>
    );
  }

  return (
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
              className={onSelect ? "cursor-pointer" : undefined}
            >
              <TableCell>
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-md border border-border bg-subtle/60">
                    {tx.transactionType === "DEPOSIT" ? (
                      <ArrowDownLeft className="h-3.5 w-3.5 text-emerald" />
                    ) : tx.transactionType === "WITHDRAWAL" ? (
                      <ArrowUpRight className="h-3.5 w-3.5 text-[#dc2626]" />
                    ) : (
                      <ArrowLeftRight className="h-3.5 w-3.5 text-secondary" />
                    )}
                  </span>
                  <span className="text-xs font-medium text-primary">
                    {tx.transactionType}
                  </span>
                </div>
              </TableCell>
              <TableCell className="font-mono text-xs text-secondary">
                {truncateUuid(tx.transactionId, 6)}
              </TableCell>
              <TableCell className="hidden max-w-[220px] truncate text-xs text-secondary md:table-cell">
                {tx.description || "—"}
              </TableCell>
              <TableCell className="text-xs text-secondary whitespace-nowrap">
                {formatDateTime(tx.occurredAt || tx.createdAt)}
              </TableCell>
              <TableCell>
                <Badge variant={tx.status === "COMPLETED" ? "success" : "neutral"}>
                  {tx.status}
                </Badge>
              </TableCell>
              <TableCell
                className={`text-right text-sm font-medium whitespace-nowrap ${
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
  );
}
