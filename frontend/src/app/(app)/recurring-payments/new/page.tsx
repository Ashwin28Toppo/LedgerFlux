"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, Repeat, Wallet } from "lucide-react";
import { toast } from "sonner";
import { ConfirmationDialog } from "@/components/finance/ConfirmationDialog";
import { WalletSummaryPanel } from "@/components/finance/WalletSummaryPanel";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { recurringPaymentApi, toApiError, walletApi } from "@/lib/api-client";
import { formatMoney, getFractionDigits } from "@/lib/money";
import {
  validateFutureDateTime,
  validateRecipientWalletId,
  validateRecurringEndDateTime,
  validateScheduledAmount,
} from "@/lib/scheduled-payment-validation";
import type { RecurringFrequency, WalletResponse } from "@/lib/types/api";
import { generateUuid, truncateUuid } from "@/lib/utils";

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

  const liveRecipientError =
    targetWalletId.length > 0 && selectedWallet
      ? validateRecipientWalletId(targetWalletId, selectedWallet.id)
      : null;

  const liveAmountError =
    selectedWallet && amount.length > 0
      ? validateScheduledAmount(amount, selectedWallet.currency)
      : null;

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

  return (
    <div className="space-y-6">
      <PageHeader
        title="New Recurring Payment"
        description="Configure automated daily, weekly, or monthly wallet-to-wallet transfers."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/recurring-payments">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Recurring
            </Link>
          </Button>
        }
      />

      {loadingWallets ? (
        <div className="grid gap-6 lg:grid-cols-5">
          <Skeleton className="h-96 lg:col-span-3" />
          <Skeleton className="h-64 lg:col-span-2" />
        </div>
      ) : wallets.length === 0 ? (
        <Card className="max-w-xl">
          <EmptyState
            icon={Wallet}
            title="No active wallets available"
            description="Create an active currency wallet before setting up a recurring payment."
            action={
              <Button asChild size="sm">
                <Link href="/wallets?create=1">
                  <Plus className="h-3.5 w-3.5" />
                  Create Wallet
                </Link>
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-5">
          <Card className="lg:col-span-3">
            <CardHeader>
              <CardTitle>Schedule Configuration</CardTitle>
              <CardDescription>
                Month-end dates are preserved automatically in UTC without drift.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {formError && <ErrorState message={formError} className="mb-4" />}

              <form onSubmit={handleReview} className="space-y-5" noValidate>
                <FormField id="sourceWallet" label="Source Wallet" required>
                  <Select
                    value={sourceWalletId}
                    onValueChange={setSourceWalletId}
                  >
                    <SelectTrigger id="sourceWallet">
                      <SelectValue placeholder="Select source wallet" />
                    </SelectTrigger>
                    <SelectContent>
                      {wallets.map((w) => (
                        <SelectItem key={w.id} value={w.id}>
                          {w.currency} —{" "}
                          {formatMoney(w.balance, w.currency, {
                            showCurrencyCode: false,
                          })}{" "}
                          ({truncateUuid(w.id, 4)})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>

                <FormField
                  id="targetWalletId"
                  label="Recipient Wallet UUID"
                  required
                  error={liveRecipientError ?? undefined}
                  description="Must be an active LedgerFlux wallet in the same currency."
                >
                  <Input
                    id="targetWalletId"
                    value={targetWalletId}
                    onChange={(e) => {
                      setTargetWalletId(e.target.value);
                      setFormError(null);
                    }}
                    placeholder="e.g. 550e8400-e29b-41d4-a716-446655440000"
                    className="font-mono text-xs"
                  />
                </FormField>

                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField
                    id="amount"
                    label="Amount"
                    required
                    error={liveAmountError ?? undefined}
                    description={
                      selectedWallet
                        ? `Up to ${getFractionDigits(
                            selectedWallet.currency
                          )} decimal places`
                        : undefined
                    }
                  >
                    <div className="relative">
                      <Input
                        id="amount"
                        type="text"
                        inputMode="decimal"
                        value={amount}
                        onChange={(e) => {
                          setAmount(e.target.value);
                          setFormError(null);
                        }}
                        placeholder="0.00"
                        className="pr-14 tabular-nums"
                      />
                      {selectedWallet && (
                        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs font-semibold text-secondary">
                          {selectedWallet.currency}
                        </span>
                      )}
                    </div>
                  </FormField>

                  <FormField id="frequency" label="Frequency" required>
                    <Select
                      value={frequency}
                      onValueChange={(v) =>
                        setFrequency(v as RecurringFrequency)
                      }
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
                  </FormField>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField
                    id="startAt"
                    label="Start Date & Time"
                    required
                    description="First execution instant (UTC)"
                  >
                    <Input
                      id="startAt"
                      type="datetime-local"
                      value={startAtLocal}
                      onChange={(e) => {
                        setStartAtLocal(e.target.value);
                        setFormError(null);
                      }}
                    />
                  </FormField>

                  <FormField
                    id="endAt"
                    label="End Date & Time"
                    description="Optional — leave blank for no end date"
                  >
                    <Input
                      id="endAt"
                      type="datetime-local"
                      value={endAtLocal}
                      onChange={(e) => {
                        setEndAtLocal(e.target.value);
                        setFormError(null);
                      }}
                    />
                  </FormField>
                </div>

                <FormField
                  id="description"
                  label="Description"
                  description={`${description.length}/255 characters (optional)`}
                >
                  <Input
                    id="description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="e.g., Monthly subscription"
                    maxLength={255}
                  />
                </FormField>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setIdempotencyKey(generateUuid())}
                    className="text-[11px] font-medium text-secondary hover:text-primary cursor-pointer"
                  >
                    Rotate Idempotency Key
                  </button>
                  <Button
                    type="submit"
                    disabled={
                      submitting ||
                      !selectedWallet ||
                      Boolean(liveRecipientError) ||
                      Boolean(liveAmountError)
                    }
                  >
                    <Repeat className="h-4 w-4" />
                    Review Recurring Schedule
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <div className="lg:col-span-2">
            <WalletSummaryPanel
              wallet={selectedWallet}
              amount={amount}
              direction="debit"
              idempotencyKey={idempotencyKey}
              notice="Each occurrence is materialized and executed idempotently. Insufficient funds on one occurrence will mark that attempt FAILED without cancelling future occurrences."
            />
          </div>
        </div>
      )}

      {selectedWallet && (
        <ConfirmationDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title="Confirm Recurring Schedule"
          description="Verify the recurring payment configuration before activating."
          details={[
            { label: "Frequency", value: frequency },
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
              value: formatMoney(amount.trim(), selectedWallet.currency),
            },
            { label: "Start (UTC)", value: resolvedStartIso },
            { label: "End (UTC)", value: resolvedEndIso ?? "No end date" },
            { label: "Description", value: description.trim() || "—" },
          ]}
          confirmLabel="Activate Schedule"
          onConfirm={handleConfirm}
          loading={submitting}
        />
      )}
    </div>
  );
}
