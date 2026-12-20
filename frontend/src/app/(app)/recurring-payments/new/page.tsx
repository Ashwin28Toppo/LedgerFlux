"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Repeat } from "lucide-react";
import { toast } from "sonner";
import { recurringPaymentApi, toApiError, walletApi } from "@/lib/api-client";
import { formatMoney, getFractionDigits } from "@/lib/money";
import {
  validateFutureDateTime,
  validateRecipientWalletId,
  validateRecurringEndDateTime,
  validateScheduledAmount,
} from "@/lib/scheduled-payment-validation";
import type { RecurringFrequency, WalletResponse } from "@/lib/types/api";
import { generateUuid } from "@/lib/utils";
import { ConfirmationDialog } from "@/components/finance/ConfirmationDialog";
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

export default function CreateRecurringPaymentPage() {
  const router = useRouter();
  const [wallets, setWallets] = useState<WalletResponse[]>([]);
  const [loadingWallets, setLoadingWallets] = useState(true);

  const [sourceWalletId, setSourceWalletId] = useState("");
  const [targetWalletId, setTargetWalletId] = useState("");
  const [amount, setAmount] = useState("");
  const [frequency, setFrequency] = useState<RecurringFrequency>("MONTHLY");
  const [startAtLocal, setStartAtLocal] = useState("");
  const [endAtLocal, setEndAtLocal] = useState("");
  const [description, setDescription] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState(() => generateUuid());

  const [formError, setFormError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resolvedStartIso, setResolvedStartIso] = useState("");
  const [resolvedEndIso, setResolvedEndIso] = useState<string | undefined>(
    undefined
  );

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
    const startCheck = validateFutureDateTime(startAtLocal);
    if (startCheck.error || !startCheck.isoString) {
      setFormError(startCheck.error ?? "Invalid start date/time.");
      return;
    }
    const endCheck = validateRecurringEndDateTime(startAtLocal, endAtLocal);
    if (endCheck.error) {
      setFormError(endCheck.error);
      return;
    }

    setResolvedStartIso(startCheck.isoString);
    setResolvedEndIso(endCheck.isoString);
    setConfirmOpen(true);
  }

  async function handleConfirm() {
    if (!selectedWallet || !resolvedStartIso) return;
    setSubmitting(true);
    try {
      await recurringPaymentApi.create(
        {
          sourceWalletId: selectedWallet.id,
          targetWalletId: targetWalletId.trim(),
          amount: amount.trim(),
          currency: selectedWallet.currency,
          frequency,
          startAt: resolvedStartIso,
          endAt: resolvedEndIso,
          description: description.trim() || undefined,
        },
        idempotencyKey
      );
      toast.success("Recurring payment schedule created");
      router.push("/recurring-payments");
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
          <Link href="/recurring-payments">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </Link>
        </Button>
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-primary">
            Create Recurring Payment
          </h1>
          <p className="text-xs text-secondary">
            Configure automated daily, weekly, or monthly transfers.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Repeat className="h-4 w-4" />
            Schedule Configuration
          </CardTitle>
          <CardDescription>
            Each occurrence will be executed via the double-entry ledger at its
            scheduled time.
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
              You need at least one active wallet to configure a recurring
              payment.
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
                        : "50.00"
                    }
                    value={amount}
                    onChange={(e) => {
                      setAmount(e.target.value);
                      resetKey();
                    }}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="frequency">Frequency</Label>
                  <Select
                    value={frequency}
                    onValueChange={(v) => {
                      setFrequency(v as RecurringFrequency);
                      resetKey();
                    }}
                  >
                    <SelectTrigger id="frequency">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="DAILY">Daily</SelectItem>
                      <SelectItem value="WEEKLY">Weekly</SelectItem>
                      <SelectItem value="MONTHLY">Monthly</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="startAt">Start Date & Time</Label>
                  <Input
                    id="startAt"
                    type="datetime-local"
                    value={startAtLocal}
                    onChange={(e) => {
                      setStartAtLocal(e.target.value);
                      resetKey();
                    }}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="endAt">End Date & Time (Optional)</Label>
                  <Input
                    id="endAt"
                    type="datetime-local"
                    value={endAtLocal}
                    onChange={(e) => {
                      setEndAtLocal(e.target.value);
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
                  placeholder="e.g. Weekly savings transfer"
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
                  <Link href="/recurring-payments">Cancel</Link>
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
        title="Confirm Recurring Payment"
        description="Review the recurring schedule details below before activating."
        confirmLabel="Create Schedule"
        loading={submitting}
        onConfirm={handleConfirm}
        warningText="If an individual occurrence fails due to insufficient funds, it will be recorded as FAILED while the recurring schedule remains active for future dates."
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
                { label: "Frequency", value: frequency },
                { label: "Start At (UTC)", value: resolvedStartIso },
                {
                  label: "End At (UTC)",
                  value: resolvedEndIso ?? "No end date",
                },
              ]
            : []
        }
      />
    </div>
  );
}
