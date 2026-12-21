import {
  getFractionDigits,
  parseDecimalToScaledBigInt,
  scaledBigIntToString,
} from "./money.ts";
import type { TransactionHistoryResponse, WalletResponse } from "./types/api.ts";

export interface CurrencyBalanceSummary {
  currency: string;
  total: string;
  walletCount: number;
}

export interface MonthlyCashFlowSummary {
  currency: string;
  income: string;
  expenses: string;
  net: string;
  isNetPositive: boolean;
  transactionCount: number;
}

export interface DailyCashFlowPoint {
  date: string;
  fullDate: string;
  inflow: number;
  outflow: number;
  net: number;
}

export function isIncomingTransaction(
  tx: TransactionHistoryResponse,
  currentUserId?: string
): boolean {
  if (tx.transactionType === "DEPOSIT") {
    return true;
  }
  return (
    tx.transactionType === "TRANSFER" &&
    Boolean(currentUserId) &&
    tx.targetUserId === currentUserId &&
    tx.sourceUserId !== currentUserId
  );
}

/**
 * Groups wallet balances strictly by ISO-4217 currency using BigInt scaled arithmetic.
 */
export function groupBalancesByCurrency(
  wallets: WalletResponse[]
): CurrencyBalanceSummary[] {
  const grouped = new Map<string, { total: bigint; count: number }>();

  for (const wallet of wallets) {
    const code = wallet.currency.trim().toUpperCase();
    const existing = grouped.get(code) ?? { total: 0n, count: 0 };
    existing.total += parseDecimalToScaledBigInt(wallet.balance);
    existing.count += 1;
    grouped.set(code, existing);
  }

  return Array.from(grouped.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, data]) => ({
      currency,
      total: scaledBigIntToString(data.total, getFractionDigits(currency)),
      walletCount: data.count,
    }));
}

/**
 * Computes monthly income, expenses, and net cash flow for a single currency
 * in the UTC month of `referenceDate` using BigInt scaled arithmetic.
 */
export function computeMonthlyCashFlow(
  transactions: TransactionHistoryResponse[],
  currency: string,
  currentUserId?: string,
  referenceDate: Date = new Date()
): MonthlyCashFlowSummary {
  const code = currency.trim().toUpperCase();
  const monthPrefix = referenceDate.toISOString().slice(0, 7); // YYYY-MM

  let incomeScaled = 0n;
  let expensesScaled = 0n;
  let transactionCount = 0;

  for (const tx of transactions) {
    if (tx.currency.trim().toUpperCase() !== code) continue;
    const timestamp = tx.occurredAt || tx.createdAt;
    if (!timestamp || timestamp.slice(0, 7) !== monthPrefix) continue;

    const scaled = parseDecimalToScaledBigInt(tx.amount);
    if (isIncomingTransaction(tx, currentUserId)) {
      incomeScaled += scaled;
    } else {
      expensesScaled += scaled;
    }
    transactionCount += 1;
  }

  const netScaled = incomeScaled - expensesScaled;
  const digits = getFractionDigits(code);

  return {
    currency: code,
    income: scaledBigIntToString(incomeScaled, digits),
    expenses: scaledBigIntToString(expensesScaled, digits),
    net: scaledBigIntToString(netScaled, digits),
    isNetPositive: netScaled >= 0n,
    transactionCount,
  };
}

/**
 * Aggregates daily inflow, outflow, and net cash flow for a single currency
 * using BigInt before converting final chart points for Recharts.
 */
export function buildDailyCashFlowSeries(
  transactions: TransactionHistoryResponse[],
  currency: string,
  currentUserId?: string,
  maxDays = 14
): DailyCashFlowPoint[] {
  const code = currency.trim().toUpperCase();
  const byDate = new Map<
    string,
    { date: string; inflow: bigint; outflow: bigint }
  >();

  for (const tx of transactions) {
    if (tx.currency.trim().toUpperCase() !== code) continue;
    const rawDate = tx.occurredAt || tx.createdAt;
    if (!rawDate) continue;
    const dateKey = new Date(rawDate).toISOString().slice(0, 10);
    const entry = byDate.get(dateKey) ?? {
      date: dateKey,
      inflow: 0n,
      outflow: 0n,
    };

    const scaled = parseDecimalToScaledBigInt(tx.amount);
    if (isIncomingTransaction(tx, currentUserId)) {
      entry.inflow += scaled;
    } else {
      entry.outflow += scaled;
    }
    byDate.set(dateKey, entry);
  }

  return Array.from(byDate.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-maxDays)
    .map((item) => {
      const net = item.inflow - item.outflow;
      return {
        date: item.date.slice(5),
        fullDate: item.date,
        inflow: Number(item.inflow) / 10000,
        outflow: Number(item.outflow) / 10000,
        net: Number(net) / 10000,
      };
    });
}
