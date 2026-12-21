import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export function ErrorState({
  message,
  onRetry,
  retryLabel = "Retry",
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col gap-3 rounded-lg border border-[#dc2626]/25 bg-[#fee2e2]/50 px-4 py-3 text-xs text-[#b91c1c] sm:flex-row sm:items-center sm:justify-between dark:bg-[#dc2626]/10 dark:text-[#f87171]",
        className
      )}
    >
      <div className="flex items-start gap-2.5 sm:items-center">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 sm:mt-0" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRetry}
          className="self-start sm:self-auto"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          {retryLabel}
        </Button>
      )}
    </div>
  );
}
