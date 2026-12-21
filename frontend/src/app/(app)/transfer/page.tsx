"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeftRight, Plus, Wallet } from "lucide-react";
import { toast } from "sonner";
import { ConfirmationDialog } from "@/components/finance/ConfirmationDialog";
import { TransactionReceiptCard } from "@/components/finance/TransactionReceiptCard";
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
import { LedgerFluxApiError, walletApi } from "@/lib/api-client";
import {
  formatMoney,
  getFractionDigits,
  validateTransactionAmount,
} from "@/lib/money";
import { validateRecipientWalletId } from "@/lib/scheduled-payment-validation";
import type { TransactionResponse, WalletResponse } from "@/lib/types/api";
import { generateUuid, truncateUuid } from "@/lib/utils";

function TransferContent() {
  const searchParams = useSearchParams();
  const initialSourceId = searchParams.get("sourceWalletId") || "";

  const [wallets, setWallets] = useState<WalletResponse[]>([]);
  const [loadingWallets, setLoadingWallets] = useState(true);
  const [sourceWalletId, setSourceWalletId] = useState(initialSourceId);
  const [targetWalletId, setTargetWalletId] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(() => generateUuid());
  const [receipt, setReceipt] = useState<{
    tx: TransactionResponse;
    wallet: WalletResponse | null;
  } | null>(null);

  useEffect(() => {
    let active = true;
    walletApi
      .listWallets()
      .then((list) => {
        if (!active) return;
        const activeWallets = list.filter((w) => w.status === "ACTIVE");
        setWallets(activeWallets);
        setSourceWalletId((prev) =>
          prev && activeWallets.some((w) => w.id === prev)
            ? prev
            : activeWallets[0]?.id ?? ""
        );
      })
      .catch((err) => {
        if (!active) return;
        toast.error(
          err instanceof LedgerFluxApiError
            ? err.message
            : "Failed to load wallets"
        );
      })
      .finally(() => {
        if (active) setLoadingWallets(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const sourceWallet = wallets.find((w) => w.id === sourceWalletId) ?? null;

  const liveRecipientError =
    targetWalletId.length > 0 && sourceWallet
      ? validateRecipientWalletId(targetWalletId, sourceWallet.id)
      : null;

  const liveAmountError =
    sourceWallet && amount.length > 0
      ? validateTransactionAmount(
          amount,
          sourceWallet.currency,
          sourceWallet.balance
        )
      : null;

  const handleReview = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!sourceWallet) {
      setFormError("Please select a source wallet");
      return;
    }

    const recipientErr = validateRecipientWalletId(
      targetWalletId,
      sourceWallet.id
    );
    if (recipientErr) {
      setFormError(recipientErr);
      return;
    }

    const amtErr = validateTransactionAmount(
      amount,
      sourceWallet.currency,
      sourceWallet.balance
    );
    if (amtErr) {
      setFormError(amtErr);
      return;
    }

    if (description.trim().length > 255) {
      setFormError("Description must not exceed 255 characters");
      return;
    }

    setConfirmOpen(true);
  };

  const handleConfirm = async () => {
    if (!sourceWallet) return;
    if (
      validateRecipientWalletId(targetWalletId, sourceWallet.id) !== null ||
      validateTransactionAmount(
        amount,
        sourceWallet.currency,
        sourceWallet.balance
      ) !== null
    ) {
      setConfirmOpen(false);
      return;
    }
    setSubmitting(true);
    try {
      const tx = await walletApi.transfer(
        {
          sourceWalletId: sourceWallet.id,
          targetWalletId: targetWalletId.trim(),
          amount: amount.trim(),
          description: description.trim() || undefined,
        },
        idempotencyKey
      );
      const updated = await walletApi
        .getWallet(sourceWallet.id)
        .catch(() => null);
      if (updated) {
        setWallets((prev) =>
          prev.map((w) => (w.id === updated.id ? updated : w))
        );
      }
      setConfirmOpen(false);
      setReceipt({ tx, wallet: updated });
      toast.success("Transfer completed");
    } catch (err) {
      setConfirmOpen(false);
      const msg =
        err instanceof LedgerFluxApiError ? err.message : "Transfer failed";
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setReceipt(null);
    setTargetWalletId("");
    setAmount("");
    setDescription("");
    setFormError(null);
    setIdempotencyKey(generateUuid());
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Wallet-to-Wallet Transfer"
        description="Send funds atomically to another LedgerFlux wallet in the same currency."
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
            description="Create an active wallet before initiating a transfer."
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
      ) : receipt ? (
        <TransactionReceiptCard
          title="Transfer Completed"
          transaction={receipt.tx}
          updatedWallet={receipt.wallet}
          onReset={handleReset}
          resetLabel="Send Another Transfer"
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-5">
          <Card className="lg:col-span-3">
            <CardHeader>
              <CardTitle>Transfer Details</CardTitle>
              <CardDescription>
                Both wallets must be active and use the exact same ISO-4217
                currency.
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
                  description="Paste the recipient's Wallet UUID from their Wallets page."
                >
                  <Input
                    id="targetWalletId"
                    type="text"
                    placeholder="e.g. 550e8400-e29b-41d4-a716-446655440000"
                    value={targetWalletId}
                    onChange={(e) => {
                      setTargetWalletId(e.target.value);
                      setFormError(null);
                    }}
                    className="font-mono text-xs"
                  />
                </FormField>

                <FormField
                  id="amount"
                  label="Amount"
                  required
                  error={liveAmountError ?? undefined}
                  description={
                    sourceWallet
                      ? `${sourceWallet.currency} supports up to ${getFractionDigits(
                          sourceWallet.currency
                        )} decimal places.`
                      : undefined
                  }
                >
                  <div className="relative">
                    <Input
                      id="amount"
                      type="text"
                      inputMode="decimal"
                      placeholder={
                        sourceWallet &&
                        getFractionDigits(sourceWallet.currency) === 0
                          ? "1000"
                          : "25.00"
                      }
                      value={amount}
                      onChange={(e) => {
                        setAmount(e.target.value);
                        setFormError(null);
                      }}
                      className="pr-14 tabular-nums"
                    />
                    {sourceWallet && (
                      <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs font-semibold text-secondary">
                        {sourceWallet.currency}
                      </span>
                    )}
                  </div>
                </FormField>

                <FormField
                  id="description"
                  label="Description"
                  description={`${description.length}/255 characters (optional)`}
                >
                  <Input
                    id="description"
                    type="text"
                    maxLength={255}
                    placeholder="e.g., Invoice #1042"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </FormField>

                <Button
                  type="submit"
                  className="w-full"
                  disabled={
                    submitting ||
                    !sourceWallet ||
                    Boolean(liveRecipientError) ||
                    Boolean(liveAmountError)
                  }
                >
                  <ArrowLeftRight className="h-4 w-4" />
                  Review Transfer
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="lg:col-span-2">
            <WalletSummaryPanel
              wallet={sourceWallet}
              amount={amount}
              direction="debit"
              idempotencyKey={idempotencyKey}
              notice="Transfers are atomic and double-entry recorded. Cross-currency transfers are rejected by the ledger."
            />
          </div>
        </div>
      )}

      {sourceWallet && (
        <ConfirmationDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title="Confirm Transfer"
          description="Verify the recipient wallet and amount before executing this transfer."
          details={[
            { label: "Operation", value: "Wallet Transfer" },
            {
              label: "From Wallet",
              value: `${sourceWallet.currency} (${sourceWallet.id})`,
              mono: true,
            },
            {
              label: "To Wallet",
              value: targetWalletId.trim(),
              mono: true,
            },
            {
              label: "Amount",
              value: formatMoney(amount.trim(), sourceWallet.currency),
            },
            { label: "Description", value: description.trim() || "—" },
          ]}
          confirmLabel="Confirm Transfer"
          onConfirm={handleConfirm}
          loading={submitting}
          warningText="Completed wallet transfers cannot be reversed automatically."
        />
      )}
    </div>
  );
}

export default function TransferPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-12 w-56" />
          <div className="grid gap-6 lg:grid-cols-5">
            <Skeleton className="h-96 lg:col-span-3" />
            <Skeleton className="h-64 lg:col-span-2" />
          </div>
        </div>
      }
    >
      <TransferContent />
    </Suspense>
  );
}
