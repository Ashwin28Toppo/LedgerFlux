import test from "node:test";
import assert from "node:assert/strict";
import {
  validateFutureDateTime,
  validateRecipientWalletId,
  validateRecurringEndDateTime,
  validateScheduledAmount,
} from "./scheduled-payment-validation.ts";

test("validateScheduledAmount enforces ISO-4217 precision and rejects zero/negative", () => {
  assert.equal(validateScheduledAmount("25.50", "USD"), null);
  assert.equal(validateScheduledAmount("1000", "JPY"), null);
  assert.ok(validateScheduledAmount("0", "USD"));
  assert.ok(validateScheduledAmount("-15.00", "USD"));
  assert.ok(validateScheduledAmount("10.123", "USD"));
  assert.ok(validateScheduledAmount("10.5", "JPY"));
});

test("validateRecipientWalletId enforces UUID format and distinct wallets", () => {
  const src = "11111111-1111-1111-1111-111111111111";
  const dst = "22222222-2222-2222-2222-222222222222";
  assert.equal(validateRecipientWalletId(dst, src), null);
  assert.ok(validateRecipientWalletId("", src));
  assert.ok(validateRecipientWalletId("not-a-uuid", src));
  assert.ok(validateRecipientWalletId(src, src));
});

test("validateFutureDateTime rejects past and invalid timestamps", () => {
  const now = new Date("2027-01-15T12:00:00Z");
  const past = validateFutureDateTime("2027-01-15T11:59:00Z", now);
  assert.ok(past.error);
  assert.equal(past.isoString, null);

  const future = validateFutureDateTime("2027-01-16T12:00:00Z", now);
  assert.equal(future.error, null);
  assert.equal(future.isoString, "2027-01-16T12:00:00.000Z");
});

test("validateRecurringEndDateTime ensures end is on or after start", () => {
  const invalid = validateRecurringEndDateTime(
    "2027-02-01T10:00:00Z",
    "2027-01-31T10:00:00Z"
  );
  assert.ok(invalid.error);

  const valid = validateRecurringEndDateTime(
    "2027-02-01T10:00:00Z",
    "2027-03-01T10:00:00Z"
  );
  assert.equal(valid.error, null);
  assert.equal(valid.isoString, "2027-03-01T10:00:00.000Z");

  const empty = validateRecurringEndDateTime("2027-02-01T10:00:00Z", "");
  assert.equal(empty.error, null);
  assert.equal(empty.isoString, undefined);
});
