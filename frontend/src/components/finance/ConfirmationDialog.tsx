"use client";

import { AlertTriangle, Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export interface ConfirmationDetail {
  label: string;
  value: string;
  mono?: boolean;
}

interface ConfirmationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  details: ConfirmationDetail[];
  confirmLabel: string;
  onConfirm: () => Promise<void> | void;
  loading?: boolean;
  warningText?: string;
}

export function ConfirmationDialog({
  open,
  onOpenChange,
  title,
  description,
  details,
  confirmLabel,
  onConfirm,
  loading = false,
  warningText,
}: ConfirmationDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !loading && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-emerald/25 bg-emerald-soft text-emerald">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <DialogTitle>{title}</DialogTitle>
          </div>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="mt-2 divide-y divide-border rounded-xl border border-border bg-subtle/35">
          {details.map((item) => (
            <div
              key={item.label}
              className="flex items-start justify-between gap-4 px-3.5 py-2.5 text-xs"
            >
              <span className="shrink-0 text-secondary">{item.label}</span>
              <span
                className={`text-right font-medium text-primary break-all ${
                  item.mono ? "font-mono text-[11px]" : "tabular-nums"
                }`}
              >
                {item.value}
              </span>
            </div>
          ))}
        </div>

        {warningText && (
          <div className="mt-2 flex items-start gap-2 rounded-lg border border-[#d97706]/30 bg-[#fef3c7]/60 px-3 py-2.5 text-xs text-[#92400e] dark:bg-[#d97706]/10 dark:text-[#fbbf24]">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{warningText}</span>
          </div>
        )}

        <DialogFooter className="mt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button type="button" onClick={onConfirm} disabled={loading}>
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {loading ? "Processing..." : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
