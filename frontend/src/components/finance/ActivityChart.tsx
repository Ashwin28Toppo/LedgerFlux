"use client";

import { useMemo, useState } from "react";
import { BarChart3 } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { buildDailyCashFlowSeries } from "@/lib/analytics";
import type { TransactionHistoryResponse } from "@/lib/types/api";
import { cn } from "@/lib/utils";

interface ActivityChartProps {
  transactions: TransactionHistoryResponse[];
  currentUserId?: string;
  preferredCurrency?: string;
}

type ChartViewMode = "volume" | "net";

export function ActivityChart({
  transactions,
  currentUserId,
  preferredCurrency,
}: ActivityChartProps) {
  const currencies = useMemo(() => {
    const set = new Set(transactions.map((t) => t.currency.toUpperCase()));
    return Array.from(set).sort();
  }, [transactions]);

  const [selectedCurrency, setSelectedCurrency] = useState<string>("");
  const [viewMode, setViewMode] = useState<ChartViewMode>("volume");

  const activeCurrency =
    selectedCurrency && currencies.includes(selectedCurrency)
      ? selectedCurrency
      : preferredCurrency && currencies.includes(preferredCurrency)
        ? preferredCurrency
        : currencies[0] ?? "";

  const chartData = useMemo(() => {
    if (!activeCurrency) return [];
    return buildDailyCashFlowSeries(
      transactions,
      activeCurrency,
      currentUserId,
      14
    );
  }, [transactions, activeCurrency, currentUserId]);

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-col gap-3 space-y-0 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Cash-Flow Analytics</CardTitle>
          <p className="mt-0.5 text-xs text-secondary">
            {viewMode === "volume"
              ? "Daily inflows vs. outflows from recorded ledger activity"
              : "Daily net cash-flow trend across recorded days"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-border bg-subtle/60 p-0.5 text-[11px] font-medium">
            <button
              type="button"
              onClick={() => setViewMode("volume")}
              className={cn(
                "rounded-md px-2.5 py-1 transition-all duration-150 cursor-pointer",
                viewMode === "volume"
                  ? "bg-surface text-primary shadow-2xs"
                  : "text-secondary hover:text-primary"
              )}
            >
              Inflow / Outflow
            </button>
            <button
              type="button"
              onClick={() => setViewMode("net")}
              className={cn(
                "rounded-md px-2.5 py-1 transition-all duration-150 cursor-pointer",
                viewMode === "net"
                  ? "bg-surface text-primary shadow-2xs"
                  : "text-secondary hover:text-primary"
              )}
            >
              Net Trend
            </button>
          </div>

          {currencies.length > 1 && (
            <Select value={activeCurrency} onValueChange={setSelectedCurrency}>
              <SelectTrigger
                className="h-7 w-20 text-xs"
                aria-label="Chart currency"
              >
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
        </div>
      </CardHeader>

      <CardContent>
        {chartData.length === 0 ? (
          <EmptyState
            icon={BarChart3}
            title="No cash-flow data yet"
            description="Daily inflow, outflow, and net trend charts will appear once transactions are recorded."
            className="h-64 py-6"
          />
        ) : (
          <div className="h-64 w-full min-w-0 sm:h-72">
            <ResponsiveContainer width="100%" height="100%">
              {viewMode === "volume" ? (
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
                    width={52}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--bg-subtle)", opacity: 0.45 }}
                    contentStyle={{
                      backgroundColor: "var(--bg-elevated)",
                      borderColor: "var(--border-strong)",
                      borderRadius: "10px",
                      boxShadow: "var(--shadow-elevated)",
                      fontSize: "12px",
                      color: "var(--text-primary)",
                    }}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: "11px", paddingTop: "8px" }}
                  />
                  <Bar
                    dataKey="inflow"
                    name={`Inflow (${activeCurrency})`}
                    fill="var(--accent-primary)"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                  />
                  <Bar
                    dataKey="outflow"
                    name={`Outflow (${activeCurrency})`}
                    fill="var(--text-secondary)"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                  />
                </BarChart>
              ) : (
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="netAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor="var(--accent-primary)"
                        stopOpacity={0.28}
                      />
                      <stop
                        offset="100%"
                        stopColor="var(--accent-primary)"
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>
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
                    width={52}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--bg-elevated)",
                      borderColor: "var(--border-strong)",
                      borderRadius: "10px",
                      boxShadow: "var(--shadow-elevated)",
                      fontSize: "12px",
                      color: "var(--text-primary)",
                    }}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: "11px", paddingTop: "8px" }}
                  />
                  <Area
                    type="monotone"
                    dataKey="net"
                    name={`Net Cash Flow (${activeCurrency})`}
                    stroke="var(--accent-primary)"
                    strokeWidth={2}
                    fill="url(#netAreaGrad)"
                  />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
