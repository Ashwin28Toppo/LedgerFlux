import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

interface MoneyDisplayProps {
  amount: string | number;
  currency: string;
  sign?: "none" | "plus" | "minus";
  showCurrencyCode?: boolean;
  className?: string;
}

export function MoneyDisplay({
  amount,
  currency,
  sign = "none",
  showCurrencyCode = true,
  className,
}: MoneyDisplayProps) {
  return (
    <span className={cn("tabular-nums font-medium", className)}>
      {formatMoney(amount, currency, { sign, showCurrencyCode })}
    </span>
  );
}
