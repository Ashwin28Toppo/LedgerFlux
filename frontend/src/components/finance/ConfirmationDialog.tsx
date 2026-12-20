"use client";

import { AlertTriangle, Loader2 } from "lucide-react";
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
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="mt-3 space-y-2 rounded-md border border-border bg-subtle/40 p-3">
          {details.map((item) => (
            <div
              key={item.label}
              className="flex items-start justify-between gap-4 text-xs"
            >
              <span className="text-secondary shrink-0">{item.label}</span>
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
          <div className="mt-3 flex items-start gap-2 rounded-md border border-[#d97706]/30 bg-[#fef3c7]/60 px-3 py-2 text-xs text-[#92400e] dark:bg-[#d97706]/10 dark:text-[#fbbf24]">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{warningText}</span>
          </div>
        )}

        <DialogFooter>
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
