"use client";

import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { parseDecimalToScaledBigInt } from "@/lib/money";
import type { TransactionHistoryResponse } from "@/lib/types/api";

interface ActivityChartProps {
  transactions: TransactionHistoryResponse[];
  currentUserId?: string;
}

export function ActivityChart({ transactions, currentUserId }: ActivityChartProps) {
  const currencies = useMemo(() => {
    const set = new Set(transactions.map((t) => t.currency));
    return Array.from(set).sort();
  }, [transactions]);

  const [selectedCurrency, setSelectedCurrency] = useState<string>("");
  const activeCurrency =
    selectedCurrency && currencies.includes(selectedCurrency)
      ? selectedCurrency
      : currencies[0] ?? "";

  const chartData = useMemo(() => {
    if (!activeCurrency) return [];
    const byDate = new Map<string, { date: string; inflow: bigint; outflow: bigint }>();

    for (const tx of transactions) {
      if (tx.currency !== activeCurrency) continue;
      const dateKey = new Date(tx.occurredAt || tx.createdAt)
        .toISOString()
        .slice(0, 10);
      const entry = byDate.get(dateKey) ?? {
        date: dateKey,
        inflow: 0n,
        outflow: 0n,
      };
      const scaled = parseDecimalToScaledBigInt(tx.amount);
      const isIncomingTransfer =
        tx.transactionType === "TRANSFER" &&
        currentUserId &&
        tx.targetUserId === currentUserId &&
        tx.sourceUserId !== currentUserId;

      if (tx.transactionType === "DEPOSIT" || isIncomingTransfer) {
        entry.inflow += scaled;
      } else {
        entry.outflow += scaled;
      }
      byDate.set(dateKey, entry);
    }

    return Array.from(byDate.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-14)
      .map((item) => ({
        date: item.date.slice(5),
        inflow: Number(item.inflow) / 10000,
        outflow: Number(item.outflow) / 10000,
      }));
  }, [transactions, activeCurrency, currentUserId]);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <div>
          <CardTitle>Activity Summary</CardTitle>
          <p className="text-xs text-secondary mt-0.5">
            Inflows vs. outflows from recent transactions
          </p>
        </div>
        {currencies.length > 1 && (
          <Select value={activeCurrency} onValueChange={setSelectedCurrency}>
            <SelectTrigger className="w-24 h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {currencies.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </CardHeader>
      <CardContent>
        {chartData.length === 0 ? (
          <div className="flex h-52 items-center justify-center text-center">
            <div>
              <p className="text-sm font-medium text-primary">
                No activity data yet
              </p>
              <p className="mt-1 text-xs text-secondary">
                Chart appears once transactions are recorded.
              </p>
            </div>
          </div>
        ) : (
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} barGap={4}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--border-subtle)"
                />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: "var(--text-secondary)" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "var(--text-secondary)" }}
                  axisLine={false}
                  tickLine={false}
                  width={54}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                    borderRadius: "6px",
                    fontSize: "12px",
                  }}
                />
                <Bar
                  dataKey="inflow"
                  name={`Inflow (${activeCurrency})`}
                  fill="#059669"
                  radius={[3, 3, 0, 0]}
                  maxBarSize={28}
                />
                <Bar
                  dataKey="outflow"
                  name={`Outflow (${activeCurrency})`}
                  fill="#64748b"
                  radius={[3, 3, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
