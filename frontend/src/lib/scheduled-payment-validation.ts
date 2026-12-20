import { validateMonetaryAmount } from "./money.ts";

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function validateScheduledAmount(
  rawAmount: string,
  currency: string
): string | null {
  return validateMonetaryAmount(rawAmount, currency);
}

export function validateRecipientWalletId(
  recipientId: string,
  sourceWalletId: string
): string | null {
  const trimmed = recipientId.trim();
  if (!trimmed) {
    return "Recipient wallet UUID is required.";
  }
  if (!UUID_REGEX.test(trimmed)) {
    return "Enter a valid recipient wallet UUID.";
  }
  if (trimmed.toLowerCase() === sourceWalletId.toLowerCase()) {
    return "Source and recipient wallets must be different.";
  }
  return null;
}

export function validateFutureDateTime(
  localDateTimeValue: string,
  now: Date = new Date()
): { error: string | null; isoString: string | null } {
  if (!localDateTimeValue) {
    return { error: "Execution date and time are required.", isoString: null };
  }
  const parsed = new Date(localDateTimeValue);
  if (Number.isNaN(parsed.getTime())) {
    return { error: "Enter a valid date and time.", isoString: null };
  }
  if (parsed.getTime() <= now.getTime()) {
    return { error: "Scheduled time must be in the future.", isoString: null };
  }
  return { error: null, isoString: parsed.toISOString() };
}

export function validateRecurringEndDateTime(
  startLocalValue: string,
  endLocalValue: string
): { error: string | null; isoString: string | undefined } {
  if (!endLocalValue) {
    return { error: null, isoString: undefined };
  }
  const start = new Date(startLocalValue);
  const end = new Date(endLocalValue);
  if (Number.isNaN(end.getTime())) {
    return { error: "Enter a valid end date and time.", isoString: undefined };
  }
  if (!Number.isNaN(start.getTime()) && end.getTime() < start.getTime()) {
    return {
      error: "End date/time must be on or after the start date/time.",
      isoString: undefined,
    };
  }
  return { error: null, isoString: end.toISOString() };
}
