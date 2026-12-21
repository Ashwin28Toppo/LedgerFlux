const STORAGE_SCALE = 4;
const SCALE_FACTOR = 10_000n;
const MAX_INTEGER_DIGITS = 15;

export interface CurrencyOption {
  code: string;
  name: string;
  fractionDigits: number;
}

export const SUPPORTED_CURRENCIES: CurrencyOption[] = [
  { code: "USD", name: "US Dollar", fractionDigits: 2 },
  { code: "EUR", name: "Euro", fractionDigits: 2 },
  { code: "GBP", name: "British Pound", fractionDigits: 2 },
  { code: "INR", name: "Indian Rupee", fractionDigits: 2 },
  { code: "CAD", name: "Canadian Dollar", fractionDigits: 2 },
  { code: "AUD", name: "Australian Dollar", fractionDigits: 2 },
  { code: "CHF", name: "Swiss Franc", fractionDigits: 2 },
  { code: "SGD", name: "Singapore Dollar", fractionDigits: 2 },
  { code: "JPY", name: "Japanese Yen", fractionDigits: 0 },
  { code: "KWD", name: "Kuwaiti Dinar", fractionDigits: 3 },
  { code: "BHD", name: "Bahraini Dinar", fractionDigits: 3 },
  { code: "AED", name: "UAE Dirham", fractionDigits: 2 },
];

/**
 * Resolves the ISO-4217 default fraction digits for a 3-letter currency code.
 */
export function getFractionDigits(currency: string): number {
  const code = currency.trim().toUpperCase();
  const known = SUPPORTED_CURRENCIES.find((c) => c.code === code);
  if (known) return known.fractionDigits;
  try {
    const resolved = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: code,
    }).resolvedOptions();
    return resolved.maximumFractionDigits ?? 2;
  } catch {
    return 2;
  }
}

/**
 * Returns true if the input is a complete decimal string with at most STORAGE_SCALE fractional digits.
 */
export function isValidDecimalString(value: string): boolean {
  const raw = value.trim();
  if (!/^-?\d+(\.\d+)?$/.test(raw)) {
    return false;
  }
  const unsigned = raw.startsWith("-") ? raw.slice(1) : raw;
  const [, fracPart = ""] = unsigned.split(".");
  return fracPart.replace(/0+$/, "").length <= STORAGE_SCALE;
}

/**
 * Parses a decimal string or number into a BigInt scaled by 10^4 (matching backend NUMERIC(19,4))
 * without using JavaScript floating-point arithmetic.
 */
export function parseDecimalToScaledBigInt(value: string | number): bigint {
  const raw = typeof value === "number" ? String(value) : value.trim();
  if (!/^-?\d+(\.\d+)?$/.test(raw)) {
    throw new Error(`Invalid decimal value: "${value}"`);
  }

  const negative = raw.startsWith("-");
  const unsigned = negative ? raw.slice(1) : raw;
  const [intPart, fracPart = ""] = unsigned.split(".");

  const trimmedFrac = fracPart.replace(/0+$/, "");
  if (trimmedFrac.length > STORAGE_SCALE) {
    throw new Error(`Precision exceeds ${STORAGE_SCALE} decimal places`);
  }

  const paddedFrac = trimmedFrac.padEnd(STORAGE_SCALE, "0");
  const scaled = BigInt(intPart) * SCALE_FACTOR + BigInt(paddedFrac || "0");
  return negative ? -scaled : scaled;
}

/**
 * Validates user-entered monetary amount against > 0, ISO-4217 fraction digits,
 * and backend MAX_INTEGER_DIGITS (15). Returns null if valid, or an inline error message.
 */
export function validateMonetaryAmount(rawAmount: string, currency: string): string | null {
  const trimmed = rawAmount.trim();
  if (!trimmed) {
    return "Amount is required.";
  }
  if (trimmed.startsWith("-")) {
    return "Negative transactions are not allowed.";
  }
  if (!/^\d+(\.\d+)?$/.test(trimmed)) {
    return "Enter a valid positive number (e.g., 100.00).";
  }

  const [intPartRaw, fracPartRaw = ""] = trimmed.split(".");
  const intPart = intPartRaw.replace(/^0+/, "") || "0";
  if (intPart.length > MAX_INTEGER_DIGITS) {
    return "Amount exceeds maximum supported magnitude.";
  }

  const effectiveFrac = fracPartRaw.replace(/0+$/, "");
  const code = currency.trim().toUpperCase();
  const allowedDigits = getFractionDigits(code);
  if (effectiveFrac.length > allowedDigits) {
    return `${code} supports at most ${allowedDigits} decimal place${allowedDigits === 1 ? "" : "s"}.`;
  }

  const scaled = parseDecimalToScaledBigInt(trimmed);
  if (scaled <= 0n) {
    return "Amount must be greater than zero.";
  }

  return null;
}

/**
 * Validates a deposit or withdrawal amount, including optional available-balance check.
 */
export function validateTransactionAmount(
  rawAmount: string,
  currency: string,
  availableBalance?: string | number
): string | null {
  const baseError = validateMonetaryAmount(rawAmount, currency);
  if (baseError) {
    return baseError;
  }
  if (availableBalance !== undefined && compareMoney(rawAmount.trim(), availableBalance) > 0) {
    return `Insufficient funds. Available balance is ${formatMoney(availableBalance, currency)}.`;
  }
  return null;
}

/**
 * Exact BigInt comparison: returns -1 if a < b, 0 if a === b, 1 if a > b.
 */
export function compareMoney(a: string | number, b: string | number): -1 | 0 | 1 {
  const sa = parseDecimalToScaledBigInt(a);
  const sb = parseDecimalToScaledBigInt(b);
  if (sa < sb) return -1;
  if (sa > sb) return 1;
  return 0;
}

/**
 * Sums amounts of the SAME currency using BigInt scaled arithmetic and returns a fixed-scale string.
 */
export function sumSameCurrency(amounts: Array<string | number>, currency: string): string {
  let total = 0n;
  for (const amt of amounts) {
    total += parseDecimalToScaledBigInt(amt);
  }
  return scaledBigIntToString(total, getFractionDigits(currency));
}

export function scaledBigIntToString(scaled: bigint, fractionDigits: number): string {
  const negative = scaled < 0n;
  const abs = negative ? -scaled : scaled;
  const intPart = abs / SCALE_FACTOR;
  const fracPart4 = (abs % SCALE_FACTOR).toString().padStart(STORAGE_SCALE, "0");

  if (fractionDigits === 0) {
    return `${negative ? "-" : ""}${intPart.toString()}`;
  }
  const frac = fracPart4.slice(0, fractionDigits);
  return `${negative ? "-" : ""}${intPart.toString()}.${frac}`;
}

/**
 * Formats a monetary value with grouping separators and exact ISO-4217 decimal places
 * without converting through IEEE-754 floating point.
 * Returns "—" safely if the input is invalid or incomplete.
 */
export function formatMoney(
  amount: string | number,
  currency: string,
  options?: { showCurrencyCode?: boolean; sign?: "none" | "plus" | "minus" }
): string {
  if (typeof amount === "number" && !Number.isFinite(amount)) {
    return "—";
  }
  if (typeof amount === "string" && !isValidDecimalString(amount)) {
    return "—";
  }

  let scaled: bigint;
  try {
    scaled = parseDecimalToScaledBigInt(amount);
  } catch {
    return "—";
  }

  const code = currency.trim().toUpperCase();
  const fractionDigits = getFractionDigits(code);
  const negative = scaled < 0n;
  const abs = negative ? -scaled : scaled;

  const intPart = abs / SCALE_FACTOR;
  const groupedInt = intPart.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const fracPart4 = (abs % SCALE_FACTOR).toString().padStart(STORAGE_SCALE, "0");
  const frac = fractionDigits > 0 ? `.${fracPart4.slice(0, fractionDigits)}` : "";

  let prefix = "";
  if (negative || options?.sign === "minus") {
    prefix = "-";
  } else if (options?.sign === "plus") {
    prefix = "+";
  }

  const showCode = options?.showCurrencyCode ?? true;
  return showCode ? `${prefix}${groupedInt}${frac} ${code}` : `${prefix}${groupedInt}${frac}`;
}

/**
 * Computes the projected wallet balance after a valid credit or debit using BigInt arithmetic.
 * Returns null if the entered amount is empty or invalid.
 */
export function computeProjectedBalance(
  currentBalance: string | number,
  rawAmount: string,
  currency: string,
  direction: "credit" | "debit"
): string | null {
  if (validateMonetaryAmount(rawAmount, currency) !== null) {
    return null;
  }
  const currentScaled = parseDecimalToScaledBigInt(currentBalance);
  const deltaScaled = parseDecimalToScaledBigInt(rawAmount.trim());
  const projected =
    direction === "credit"
      ? currentScaled + deltaScaled
      : currentScaled - deltaScaled;
  if (projected < 0n) {
    return null;
  }
  return scaledBigIntToString(projected, getFractionDigits(currency));
}
