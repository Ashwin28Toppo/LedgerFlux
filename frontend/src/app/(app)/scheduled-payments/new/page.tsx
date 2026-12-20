"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CalendarClock } from "lucide-react";
import { toast } from "sonner";
import { scheduledPaymentApi, toApiError, walletApi } from "@/lib/api-client";
import { formatMoney, getFractionDigits } from "@/lib/money";
import {
  validateFutureDateTime,
  validateRecipientWalletId,
  validateScheduledAmount,
} from "@/lib/scheduled-payment-validation";
import type { WalletResponse } from "@/lib/types/api";
import { generateUuid } from "@/lib/utils";
import { ConfirmationDialog } from "@/components/finance/ConfirmationDialog";
import { MoneyDisplay } from "@/components/finance/MoneyDisplay";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";

export default function CreateScheduledTransferPage() {
  const router = useRouter();
  const [wallets, setWallets] = useState<WalletResponse[]>([]);
  const [loadingWallets, setLoadingWallets] = useState(true);

  const [sourceWalletId, setSourceWalletId] = useState("");
  const [targetWalletId, setTargetWalletId] = useState("");
  const [amount, setAmount] = useState("");
  const [scheduledAtLocal, setScheduledAtLocal] = useState("");
  const [description, setDescription] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState(() => generateUuid());

  const [formError, setFormError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resolvedIso, setResolvedIso] = useState("");

  useEffect(() => {
    walletApi
      .listWallets()
      .then((list) => {
        const active = list.filter((w) => w.status === "ACTIVE");
        setWallets(active);
        if (active.length > 0) {
          setSourceWalletId(active[0].id);
        }
      })
      .catch((err) => toast.error(toApiError(err).message))
      .finally(() => setLoadingWallets(false));
  }, []);

  const selectedWallet = wallets.find((w) => w.id === sourceWalletId) ?? null;

  function handleReview(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!selectedWallet) {
      setFormError("Select an active source wallet.");
      return;
    }
    const recipientErr = validateRecipientWalletId(
      targetWalletId,
      selectedWallet.id
    );
    if (recipientErr) {
      setFormError(recipientErr);
      return;
    }
    const amountErr = validateScheduledAmount(amount, selectedWallet.currency);
    if (amountErr) {
      setFormError(amountErr);
      return;
    }
    const dateCheck = validateFutureDateTime(scheduledAtLocal);
    if (dateCheck.error || !dateCheck.isoString) {
      setFormError(dateCheck.error ?? "Invalid execution date/time.");
      return;
    }

    setResolvedIso(dateCheck.isoString);
    setConfirmOpen(true);
  }

  async function handleConfirm() {
    if (!selectedWallet || !resolvedIso) return;
    setSubmitting(true);
    try {
      await scheduledPaymentApi.create(
        {
          sourceWalletId: selectedWallet.id,
          targetWalletId: targetWalletId.trim(),
          amount: amount.trim(),
          scheduledAt: resolvedIso,
          description: description.trim() || undefined,
        },
        idempotencyKey
      );
      toast.success("Scheduled transfer created");
      router.push("/scheduled-payments");
    } catch (err) {
      const apiErr = toApiError(err);
      setFormError(apiErr.message);
      toast.error(apiErr.message);
      setConfirmOpen(false);
    } finally {
      setSubmitting(false);
    }
  }

  function resetKey() {
    setIdempotencyKey(generateUuid());
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <Button asChild variant="outline" size="sm">
          <Link href="/scheduled-payments">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </Link>
        </Button>
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-primary">
            Schedule Transfer
          </h1>
          <p className="text-xs text-secondary">
            Set up a one-time transfer to execute automatically at a future date
            and time.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarClock className="h-4 w-4" />
            Transfer Details
          </CardTitle>
          <CardDescription>
            Your wallet balance will not change until the scheduled execution
            time.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loadingWallets ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : wallets.length === 0 ? (
            <p className="text-sm text-secondary">
              You need at least one active wallet to schedule a transfer.
            </p>
          ) : (
            <form onSubmit={handleReview} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="sourceWallet">Source Wallet</Label>
                <Select
                  value={sourceWalletId}
                  onValueChange={(v) => {
                    setSourceWalletId(v);
                    resetKey();
                  }}
                >
                  <SelectTrigger id="sourceWallet">
                    <SelectValue placeholder="Select source wallet" />
                  </SelectTrigger>
                  <SelectContent>
                    {wallets.map((w) => (
                      <SelectItem key={w.id} value={w.id}>
                        {w.currency} Wallet —{" "}
                        {formatMoney(w.balance, w.currency, {
                          showCurrencyCode: true,
                        })}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {selectedWallet && (
                  <p className="text-xs text-secondary">
                    Current balance:{" "}
                    <MoneyDisplay
                      amount={selectedWallet.balance}
                      currency={selectedWallet.currency}
                      showCurrencyCode
                    />
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="targetWallet">Recipient Wallet UUID</Label>
                <Input
                  id="targetWallet"
                  placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                  value={targetWalletId}
                  onChange={(e) => {
                    setTargetWalletId(e.target.value);
                    resetKey();
                  }}
                  className="font-mono text-xs"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="amount">
                    Amount ({selectedWallet?.currency ?? "Currency"})
                  </Label>
                  <Input
                    id="amount"
                    inputMode="decimal"
                    placeholder={
                      selectedWallet &&
                      getFractionDigits(selectedWallet.currency) === 0
                        ? "1000"
                        : "25.00"
                    }
                    value={amount}
                    onChange={(e) => {
                      setAmount(e.target.value);
                      resetKey();
                    }}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="scheduledAt">Execution Date & Time</Label>
                  <Input
                    id="scheduledAt"
                    type="datetime-local"
                    value={scheduledAtLocal}
                    onChange={(e) => {
                      setScheduledAtLocal(e.target.value);
                      resetKey();
                    }}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="description">Description (Optional)</Label>
                <Input
                  id="description"
                  maxLength={255}
                  placeholder="e.g. Monthly rent payment"
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    resetKey();
                  }}
                />
              </div>

              {formError && (
                <div className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                  {formError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button asChild type="button" variant="outline">
                  <Link href="/scheduled-payments">Cancel</Link>
                </Button>
                <Button type="submit">Review & Confirm</Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      <ConfirmationDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Confirm Scheduled Transfer"
        description="Please review the details below before scheduling this transfer."
        confirmLabel="Schedule Transfer"
        loading={submitting}
        onConfirm={handleConfirm}
        warningText="Funds will be debited at the scheduled execution time. If your balance is insufficient at that time, the transfer will fail."
        details={
          selectedWallet
            ? [
                {
                  label: "Source Wallet",
                  value: `${selectedWallet.currency} (${selectedWallet.id})`,
                  mono: true,
                },
                {
                  label: "Recipient Wallet",
                  value: targetWalletId.trim(),
                  mono: true,
                },
                {
                  label: "Amount",
                  value: formatMoney(amount, selectedWallet.currency, {
                    showCurrencyCode: true,
                  }),
                },
                {
                  label: "Scheduled At (UTC)",
                  value: resolvedIso,
                },
                {
                  label: "Description",
                  value: description.trim() || "—",
                },
              ]
            : []
        }
      />
    </div>
  );
}
