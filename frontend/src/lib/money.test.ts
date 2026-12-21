import test from "node:test";
import assert from "node:assert/strict";
import {
  compareMoney,
  computeProjectedBalance,
  formatMoney,
  parseDecimalToScaledBigInt,
  sumSameCurrency,
  validateMonetaryAmount,
  validateTransactionAmount,
} from "./money.ts";

test("parseDecimalToScaledBigInt handles scale 4 without floating point drift", () => {
  assert.equal(parseDecimalToScaledBigInt("0.1"), 1000n);
  assert.equal(parseDecimalToScaledBigInt("0.2"), 2000n);
  assert.equal(
    parseDecimalToScaledBigInt("0.1") + parseDecimalToScaledBigInt("0.2"),
    3000n
  );
  assert.equal(parseDecimalToScaledBigInt("1234.5678"), 12345678n);
  assert.equal(parseDecimalToScaledBigInt("-10.50"), -105000n);
});

test("validateMonetaryAmount rejects negative and incomplete negative inputs", () => {
  assert.equal(
    validateMonetaryAmount("-", "INR"),
    "Negative transactions are not allowed."
  );
  assert.equal(
    validateMonetaryAmount("-.", "USD"),
    "Negative transactions are not allowed."
  );
  assert.equal(
    validateMonetaryAmount("-100", "INR"),
    "Negative transactions are not allowed."
  );
  assert.equal(
    validateMonetaryAmount("-0.01", "USD"),
    "Negative transactions are not allowed."
  );
});

test("validateMonetaryAmount rejects zero and incomplete non-negative inputs", () => {
  assert.equal(
    validateMonetaryAmount("0", "INR"),
    "Amount must be greater than zero."
  );
  assert.equal(
    validateMonetaryAmount("0.00", "USD"),
    "Amount must be greater than zero."
  );
  assert.equal(
    validateMonetaryAmount(".", "USD"),
    "Enter a valid positive number (e.g., 100.00)."
  );
  assert.equal(
    validateMonetaryAmount("12.", "USD"),
    "Enter a valid positive number (e.g., 100.00)."
  );
  assert.equal(validateMonetaryAmount("", "USD"), "Amount is required.");
});

test("validateMonetaryAmount enforces ISO-4217 currency precision without rounding", () => {
  assert.equal(validateMonetaryAmount("100", "INR"), null);
  assert.equal(validateMonetaryAmount("100.50", "INR"), null);
  assert.equal(validateMonetaryAmount("100.50", "USD"), null);
  assert.match(
    validateMonetaryAmount("100.123", "INR") ?? "",
    /INR supports at most 2 decimal places/
  );
  assert.match(
    validateMonetaryAmount("100.505", "USD") ?? "",
    /USD supports at most 2 decimal places/
  );
  assert.equal(validateMonetaryAmount("500", "JPY"), null);
  assert.match(
    validateMonetaryAmount("500.5", "JPY") ?? "",
    /JPY supports at most 0 decimal places/
  );
  assert.equal(validateMonetaryAmount("10.125", "BHD"), null);
  assert.match(
    validateMonetaryAmount("10.1234", "BHD") ?? "",
    /BHD supports at most 3 decimal places/
  );
});

test("validateTransactionAmount covers deposit and withdrawal validation rules", () => {
  // Deposit (no balance cap)
  assert.equal(validateTransactionAmount("100.50", "INR"), null);
  assert.equal(
    validateTransactionAmount("-", "INR"),
    "Negative transactions are not allowed."
  );

  // Withdrawal (enforces available balance)
  assert.equal(validateTransactionAmount("50.00", "INR", "100.00"), null);
  assert.equal(validateTransactionAmount("100.00", "INR", "100.00"), null);
  assert.match(
    validateTransactionAmount("100.01", "INR", "100.00") ?? "",
    /Insufficient funds/
  );
  assert.equal(
    validateTransactionAmount("-25", "INR", "100.00"),
    "Negative transactions are not allowed."
  );
});

test("compareMoney compares exact scaled BigInts", () => {
  assert.equal(compareMoney("100.00", "100.0000"), 0);
  assert.equal(compareMoney("99.99", "100.00"), -1);
  assert.equal(compareMoney("100.01", "100.00"), 1);
});

test("sumSameCurrency and formatMoney produce exact formatted totals and safe fallbacks", () => {
  const total = sumSameCurrency(["0.10", "0.20", "1000.00"], "USD");
  assert.equal(total, "1000.30");
  assert.equal(formatMoney(total, "USD"), "1,000.30 USD");
  assert.equal(formatMoney("2500", "JPY"), "2,500 JPY");
  assert.equal(formatMoney("12.345", "BHD", { sign: "plus" }), "+12.345 BHD");

  // Safe fallbacks on invalid or incomplete inputs
  assert.equal(formatMoney("-", "INR"), "—");
  assert.equal(formatMoney(".", "USD"), "—");
  assert.equal(formatMoney("-.", "USD"), "—");
  assert.equal(formatMoney("", "USD"), "—");
  assert.equal(formatMoney("abc", "USD"), "—");
  assert.equal(formatMoney("100.12345", "USD"), "—");
  assert.equal(formatMoney(Number.NaN, "USD"), "—");
});

test("computeProjectedBalance computes BigInt post-transaction balances safely", () => {
  assert.equal(computeProjectedBalance("100.00", "25.50", "USD", "credit"), "125.50");
  assert.equal(computeProjectedBalance("100.00", "25.50", "USD", "debit"), "74.50");
  assert.equal(computeProjectedBalance("100.00", "100.00", "USD", "debit"), "0.00");
  assert.equal(computeProjectedBalance("100.00", "100.01", "USD", "debit"), null);
  assert.equal(computeProjectedBalance("100.00", "-5", "USD", "credit"), null);
  assert.equal(computeProjectedBalance("1000", "250", "JPY", "credit"), "1250");
});
