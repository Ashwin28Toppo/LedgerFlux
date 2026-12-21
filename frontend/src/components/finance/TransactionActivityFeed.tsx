"use client";

import { useMemo } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  ChevronRight,
  History,
} from "lucide-react";
import { MoneyDisplay } from "@/components/finance/MoneyDisplay";
import { StatusBadge } from "@/components/finance/StatusBadge";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import type { TransactionHistoryResponse } from "@/lib/types/api";
import { cn, formatDateTime, truncateUuid } from "@/lib/utils";

interface TransactionActivityFeedProps {
  transactions: TransactionHistoryResponse[];
  currentUserId?: string;
  loading?: boolean;
  groupByDate?: boolean;
  onSelect?: (tx: TransactionHistoryResponse) => void;
}

function getDateGroupKey(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "unknown";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

function formatDateGroupLabel(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "Unknown Date";

  const now = new Date();
  const todayKey = getDateGroupKey(now.toISOString());
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const yesterdayKey = getDateGroupKey(yesterday.toISOString());
  const targetKey = getDateGroupKey(isoString);

  const formatted = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(d);

  if (targetKey === todayKey) return `Today · ${formatted}`;
  if (targetKey === yesterdayKey) return `Yesterday · ${formatted}`;
  return formatted;
}

function formatTimeOnly(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function TransactionActivityFeed({
  transactions,
  currentUserId,
  loading = false,
  groupByDate = true,
  onSelect,
}: TransactionActivityFeedProps) {
  const groups = useMemo(() => {
    if (!groupByDate) {
      return [{ key: "all", label: null as string | null, items: transactions }];
    }

    const map = new Map<string, { label: string; items: TransactionHistoryResponse[] }>();
    for (const tx of transactions) {
      const ts = tx.occurredAt || tx.createdAt;
      const key = getDateGroupKey(ts);
      const existing = map.get(key);
      if (existing) {
        existing.items.push(tx);
      } else {
        map.set(key, {
          label: formatDateGroupLabel(ts),
          items: [tx],
        });
      }
    }

    return Array.from(map.entries()).map(([key, val]) => ({
      key,
      label: val.label,
      items: val.items,
    }));
  }, [transactions, groupByDate]);

  if (loading) {
    return (
      <div className="space-y-3 p-4 sm:p-5">
        <Skeleton className="h-4 w-32 rounded" />
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (transactions.length === 0) {
    return (
      <EmptyState
        icon={History}
        title="No transactions found"
        description="Completed deposits, withdrawals, and transfers matching your criteria will appear here."
        className="m-4 sm:m-5"
      />
    );
  }

  return (
    <div className="divide-y divide-border">
      {groups.map((group) => (
        <div key={group.key}>
          {group.label && (
            <div className="flex items-center justify-between bg-subtle/45 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-secondary sm:px-5">
              <span>{group.label}</span>
              <span className="font-mono text-[10px] font-medium text-muted">
                {group.items.length}{" "}
                {group.items.length === 1 ? "entry" : "entries"}
              </span>
            </div>
          )}

          <div className="divide-y divide-border/80">
            {group.items.map((tx) => {
              const isIncomingTransfer =
                tx.transactionType === "TRANSFER" &&
                currentUserId &&
                tx.targetUserId === currentUserId &&
                tx.sourceUserId !== currentUserId;
              const isDeposit = tx.transactionType === "DEPOSIT";
              const isCredit = isDeposit || isIncomingTransfer;
              const sign = isCredit ? "plus" : "minus";
              const ts = tx.occurredAt || tx.createdAt;

              const typeLabel =
                tx.transactionType === "TRANSFER"
                  ? isIncomingTransfer
                    ? "Incoming Transfer"
                    : "Outgoing Transfer"
                  : tx.transactionType === "DEPOSIT"
                    ? "Deposit"
                    : "Withdrawal";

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
                    "group flex items-center justify-between gap-3 px-4 py-3.5 transition-colors sm:px-5",
                    onSelect &&
                      "cursor-pointer hover:bg-subtle/50 focus-visible:bg-subtle/60 focus-visible:outline-none"
                  )}
                >
                  {/* Left: Icon + Primary Description + Metadata */}
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors",
                        isDeposit
                          ? "border-emerald/25 bg-emerald-soft text-emerald"
                          : tx.transactionType === "WITHDRAWAL"
                            ? "border-[#dc2626]/20 bg-[#fee2e2]/60 text-[#dc2626] dark:bg-[#dc2626]/10 dark:text-[#f87171]"
                            : isIncomingTransfer
                              ? "border-emerald/25 bg-emerald-soft text-emerald"
                              : "border-border bg-subtle/70 text-secondary"
                      )}
                    >
                      {isDeposit ? (
                        <ArrowDownLeft className="h-4 w-4" />
                      ) : tx.transactionType === "WITHDRAWAL" ? (
                        <ArrowUpRight className="h-4 w-4" />
                      ) : (
                        <ArrowLeftRight className="h-4 w-4" />
                      )}
                    </span>

                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-medium text-primary">
                          {tx.description || typeLabel}
                        </p>
                        <span className="hidden rounded border border-border bg-subtle/70 px-1.5 py-0.5 text-[10px] font-medium text-secondary sm:inline-block">
                          {typeLabel}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-secondary">
                        <span className="font-mono text-muted">
                          {truncateUuid(tx.transactionId, 6)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="whitespace-nowrap">
                          {groupByDate ? formatTimeOnly(ts) : formatDateTime(ts)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Status + Signed Amount + Inspect Cue */}
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right space-y-1">
                      <p
                        className={cn(
                          "text-sm font-semibold tabular-nums whitespace-nowrap",
                          isCredit ? "text-emerald" : "text-primary"
                        )}
                      >
                        <MoneyDisplay
                          amount={tx.amount}
                          currency={tx.currency}
                          sign={sign}
                        />
                      </p>
                      <div className="flex justify-end">
                        <StatusBadge status={tx.status} />
                      </div>
                    </div>

                    {onSelect && (
                      <ChevronRight
                        className="hidden h-4 w-4 text-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-primary sm:block"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
