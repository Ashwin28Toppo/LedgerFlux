import test from "node:test";
import assert from "node:assert/strict";
import {
  buildDailyCashFlowSeries,
  computeMonthlyCashFlow,
  groupBalancesByCurrency,
} from "./analytics.ts";
import type {
  TransactionHistoryResponse,
  WalletResponse,
} from "./types/api.ts";

function makeWallet(
  id: string,
  currency: string,
  balance: string
): WalletResponse {
  return {
    id,
    userId: "user-1",
    currency,
    balance,
    status: "ACTIVE",
    createdAt: "2026-12-01T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
  };
}

function makeTx(
  overrides: Partial<TransactionHistoryResponse>
): TransactionHistoryResponse {
  return {
    transactionId: "tx-1",
    eventId: "ev-1",
    eventType: "DEPOSIT_COMPLETED",
    transactionType: "DEPOSIT",
    status: "COMPLETED",
    sourceWalletId: null,
    targetWalletId: "w-1",
    sourceUserId: "user-1",
    targetUserId: "user-1",
    amount: "100.00",
    currency: "USD",
    description: null,
    correlationId: null,
    occurredAt: "2026-12-15T10:00:00Z",
    createdAt: "2026-12-15T10:00:00Z",
    ...overrides,
  };
}

test("groupBalancesByCurrency keeps currencies isolated and sums in BigInt", () => {
  const wallets = [
    makeWallet("w-1", "USD", "0.10"),
    makeWallet("w-2", "USD", "0.20"),
    makeWallet("w-3", "JPY", "1500"),
  ];

  const grouped = groupBalancesByCurrency(wallets);
  assert.deepEqual(grouped, [
    { currency: "JPY", total: "1500", walletCount: 1 },
    { currency: "USD", total: "0.30", walletCount: 2 },
  ]);
});

test("computeMonthlyCashFlow calculates current UTC month income, expenses, and net", () => {
  const ref = new Date("2026-12-21T12:00:00Z");
  const transactions = [
    makeTx({
      transactionId: "t1",
      transactionType: "DEPOSIT",
      amount: "500.25",
      occurredAt: "2026-12-02T09:00:00Z",
    }),
    makeTx({
      transactionId: "t2",
      transactionType: "TRANSFER",
      sourceUserId: "user-2",
      targetUserId: "user-1",
      amount: "100.00",
      occurredAt: "2026-12-10T09:00:00Z",
    }),
    makeTx({
      transactionId: "t3",
      transactionType: "WITHDRAWAL",
      amount: "200.50",
      occurredAt: "2026-12-12T09:00:00Z",
    }),
    // Different month should be excluded
    makeTx({
      transactionId: "t4",
      transactionType: "DEPOSIT",
      amount: "999.00",
      occurredAt: "2026-11-30T23:59:59Z",
    }),
    // Different currency should be excluded
    makeTx({
      transactionId: "t5",
      currency: "EUR",
      transactionType: "DEPOSIT",
      amount: "300.00",
      occurredAt: "2026-12-14T09:00:00Z",
    }),
  ];

  const summary = computeMonthlyCashFlow(transactions, "USD", "user-1", ref);
  assert.equal(summary.income, "600.25");
  assert.equal(summary.expenses, "200.50");
  assert.equal(summary.net, "399.75");
  assert.equal(summary.isNetPositive, true);
  assert.equal(summary.transactionCount, 3);
});

test("computeMonthlyCashFlow reports negative net cash flow accurately", () => {
  const ref = new Date("2026-12-21T12:00:00Z");
  const transactions = [
    makeTx({
      transactionId: "t1",
      transactionType: "WITHDRAWAL",
      amount: "250.00",
      occurredAt: "2026-12-05T09:00:00Z",
    }),
  ];

  const summary = computeMonthlyCashFlow(transactions, "USD", "user-1", ref);
  assert.equal(summary.income, "0.00");
  assert.equal(summary.expenses, "250.00");
  assert.equal(summary.net, "-250.00");
  assert.equal(summary.isNetPositive, false);
});

test("buildDailyCashFlowSeries aggregates and sorts daily points", () => {
  const transactions = [
    makeTx({
      transactionId: "t1",
      transactionType: "DEPOSIT",
      amount: "120.00",
      occurredAt: "2026-12-10T08:00:00Z",
    }),
    makeTx({
      transactionId: "t2",
      transactionType: "WITHDRAWAL",
      amount: "20.00",
      occurredAt: "2026-12-10T18:00:00Z",
    }),
    makeTx({
      transactionId: "t3",
      transactionType: "DEPOSIT",
      amount: "50.00",
      occurredAt: "2026-12-11T08:00:00Z",
    }),
  ];

  const series = buildDailyCashFlowSeries(transactions, "USD", "user-1", 14);
  assert.deepEqual(series, [
    {
      date: "12-10",
      fullDate: "2026-12-10",
      inflow: 120,
      outflow: 20,
      net: 100,
    },
    {
      date: "12-11",
      fullDate: "2026-12-11",
      inflow: 50,
      outflow: 0,
      net: 50,
    },
  ]);
});
