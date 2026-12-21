"use client";

import { Input } from "@/components/ui/input";
import {
  formatMoney,
  getFractionDigits,
  parseDecimalToScaledBigInt,
} from "@/lib/money";
import { cn } from "@/lib/utils";

interface PaymentAmountFieldProps {
  id?: string;
  label?: string;
  currency?: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  availableBalance?: string | number;
  onUseMax?: (maxDecimalString: string) => void;
  disabled?: boolean;
}

function toPlainDecimalString(
  balance: string | number,
  currency: string
): string {
  try {
    const scaled = parseDecimalToScaledBigInt(balance);
    if (scaled <= 0n) return "0";
    const digits = getFractionDigits(currency);
    const intPart = (scaled / 10_000n).toString();
    if (digits === 0) return intPart;
    const fracPart = (scaled % 10_000n)
      .toString()
      .padStart(4, "0")
      .slice(0, digits);
    return `${intPart}.${fracPart}`;
  } catch {
    return "";
  }
}

export function PaymentAmountField({
  id = "amount",
  label = "Amount",
  currency,
  value,
  onChange,
  error,
  availableBalance,
  onUseMax,
  disabled,
}: PaymentAmountFieldProps) {
  const fractionDigits = currency ? getFractionDigits(currency) : 2;

  let canUseMax = false;
  let maxDecimal = "";
  if (currency && availableBalance !== undefined && onUseMax) {
    try {
      const scaled = parseDecimalToScaledBigInt(availableBalance);
      canUseMax = scaled > 0n;
      maxDecimal = toPlainDecimalString(availableBalance, currency);
    } catch {
      canUseMax = false;
    }
  }

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="text-xs font-medium text-primary"
        >
          {label} <span className="text-[#dc2626]">*</span>
        </label>

        {currency && availableBalance !== undefined && (
          <div className="flex items-center gap-2 text-[11px] text-secondary">
            <span>
              Available:{" "}
              <strong className="font-semibold text-primary tabular-nums">
                {formatMoney(availableBalance, currency)}
              </strong>
            </span>
            {onUseMax && (
              <button
                type="button"
                disabled={!canUseMax || disabled}
                onClick={() => maxDecimal && onUseMax(maxDecimal)}
                className="rounded-md border border-emerald/30 bg-emerald-soft px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald transition-colors hover:bg-emerald/20 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
              >
                Max
              </button>
            )}
          </div>
        )}
      </div>

      <div className="relative">
        <Input
          id={id}
          type="text"
          inputMode="decimal"
          disabled={disabled}
          placeholder={fractionDigits === 0 ? "1000" : "100.00"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={Boolean(error)}
          className={cn(
            "h-12 pr-20 text-lg font-semibold tracking-tight tabular-nums sm:text-xl",
            error &&
              "border-[#dc2626] focus-visible:border-[#dc2626] focus-visible:ring-[#dc2626]/25"
          )}
        />
        {currency && (
          <span className="pointer-events-none absolute inset-y-2 right-2.5 flex items-center rounded-md border border-border bg-subtle/80 px-2.5 text-xs font-bold tracking-wider text-primary">
            {currency}
          </span>
        )}
      </div>

      {error ? (
        <p className="text-xs font-medium text-[#dc2626] dark:text-[#f87171]">
          {error}
        </p>
      ) : (
        currency && (
          <p className="text-[11px] text-secondary">
            {currency} supports up to {fractionDigits} decimal place
            {fractionDigits === 1 ? "" : "s"}.
          </p>
        )
      )}
    </div>
  );
}
