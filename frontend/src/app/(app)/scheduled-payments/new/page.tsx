"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CalendarClock, Plus, Wallet } from "lucide-react";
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
import { scheduledPaymentApi, toApiError, walletApi } from "@/lib/api-client";
import { formatMoney, getFractionDigits } from "@/lib/money";
import {
  validateFutureDateTime,
  validateRecipientWalletId,
  validateScheduledAmount,
} from "@/lib/scheduled-payment-validation";
import type { WalletResponse } from "@/lib/types/api";
import { generateUuid, truncateUuid } from "@/lib/utils";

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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Schedule Transfer"
        description="Set up a one-time wallet transfer to execute automatically at a future date and time."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/scheduled-payments">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Scheduled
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
            description="Create an active currency wallet before scheduling a transfer."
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
              <CardTitle>Transfer Details</CardTitle>
              <CardDescription>
                Wallet balance is not debited until the scheduled execution
                timestamp.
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

                  <FormField
                    id="scheduledAt"
                    label="Execution Date & Time"
                    required
                    description="Converted to UTC on submission"
                  >
                    <Input
                      id="scheduledAt"
                      type="datetime-local"
                      value={scheduledAtLocal}
                      onChange={(e) => {
                        setScheduledAtLocal(e.target.value);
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
                    placeholder="e.g., Rent payment"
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
                    <CalendarClock className="h-4 w-4" />
                    Review Schedule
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
              notice="Sufficient funds are checked at the scheduled execution time, not when creating the schedule."
            />
          </div>
        </div>
      )}

      {selectedWallet && (
        <ConfirmationDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title="Confirm Scheduled Transfer"
          description="Verify the scheduled transfer details before saving."
          details={[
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
            {
              label: "Scheduled Execution (UTC)",
              value: resolvedIso,
            },
            { label: "Description", value: description.trim() || "—" },
          ]}
          confirmLabel="Confirm Schedule"
          onConfirm={handleConfirm}
          loading={submitting}
        />
      )}
    </div>
  );
}
