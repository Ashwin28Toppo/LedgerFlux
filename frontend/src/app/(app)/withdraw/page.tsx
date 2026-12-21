"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowUpFromLine, Plus, Wallet } from "lucide-react";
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
import type { TransactionResponse, WalletResponse } from "@/lib/types/api";
import { generateUuid, truncateUuid } from "@/lib/utils";

function WithdrawContent() {
  const searchParams = useSearchParams();
  const initialWalletId = searchParams.get("walletId") || "";

  const [wallets, setWallets] = useState<WalletResponse[]>([]);
  const [loadingWallets, setLoadingWallets] = useState(true);
  const [walletId, setWalletId] = useState(initialWalletId);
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
        setWalletId((prev) =>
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

  const selectedWallet = wallets.find((w) => w.id === walletId) ?? null;

  const liveAmountError =
    selectedWallet && amount.length > 0
      ? validateTransactionAmount(
          amount,
          selectedWallet.currency,
          selectedWallet.balance
        )
      : null;

  const handleReview = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!selectedWallet) {
      setFormError("Please select an active wallet");
      return;
    }
    const amtErr = validateTransactionAmount(
      amount,
      selectedWallet.currency,
      selectedWallet.balance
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
    if (!selectedWallet) return;
    if (
      validateTransactionAmount(
        amount,
        selectedWallet.currency,
        selectedWallet.balance
      ) !== null
    ) {
      setConfirmOpen(false);
      return;
    }
    setSubmitting(true);
    try {
      const tx = await walletApi.withdraw(
        selectedWallet.id,
        {
          amount: amount.trim(),
          description: description.trim() || undefined,
        },
        idempotencyKey
      );
      const updated = await walletApi
        .getWallet(selectedWallet.id)
        .catch(() => null);
      if (updated) {
        setWallets((prev) =>
          prev.map((w) => (w.id === updated.id ? updated : w))
        );
      }
      setConfirmOpen(false);
      setReceipt({ tx, wallet: updated });
      toast.success("Withdrawal completed");
    } catch (err) {
      setConfirmOpen(false);
      const msg =
        err instanceof LedgerFluxApiError ? err.message : "Withdrawal failed";
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setReceipt(null);
    setAmount("");
    setDescription("");
    setFormError(null);
    setIdempotencyKey(generateUuid());
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Withdraw Funds"
        description="Debit an active currency wallet via simulated external clearing."
      />

      {loadingWallets ? (
        <div className="grid gap-6 lg:grid-cols-5">
          <Skeleton className="h-80 lg:col-span-3" />
          <Skeleton className="h-64 lg:col-span-2" />
        </div>
      ) : wallets.length === 0 ? (
        <Card className="max-w-xl">
          <EmptyState
            icon={Wallet}
            title="No active wallets available"
            description="Create an active wallet before making a withdrawal."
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
          title="Withdrawal Completed"
          transaction={receipt.tx}
          updatedWallet={receipt.wallet}
          onReset={handleReset}
          resetLabel="Make Another Withdrawal"
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-5">
          <Card className="lg:col-span-3">
            <CardHeader>
              <CardTitle>Withdrawal Details</CardTitle>
              <CardDescription>
                Withdrawals cannot exceed the available wallet balance.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {formError && <ErrorState message={formError} className="mb-4" />}

              <form onSubmit={handleReview} className="space-y-5" noValidate>
                <FormField id="wallet" label="Source Wallet" required>
                  <Select value={walletId} onValueChange={setWalletId}>
                    <SelectTrigger id="wallet">
                      <SelectValue placeholder="Select active wallet" />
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
                  id="amount"
                  label="Amount"
                  required
                  error={liveAmountError ?? undefined}
                  description={
                    selectedWallet
                      ? `${selectedWallet.currency} supports up to ${getFractionDigits(
                          selectedWallet.currency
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
                        selectedWallet &&
                        getFractionDigits(selectedWallet.currency) === 0
                          ? "500"
                          : "50.00"
                      }
                      value={amount}
                      onChange={(e) => {
                        setAmount(e.target.value);
                        setFormError(null);
                      }}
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
                  id="description"
                  label="Description"
                  description={`${description.length}/255 characters (optional)`}
                >
                  <Input
                    id="description"
                    type="text"
                    maxLength={255}
                    placeholder="e.g., Cash payout"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </FormField>

                <Button
                  type="submit"
                  className="w-full"
                  disabled={
                    submitting || !selectedWallet || Boolean(liveAmountError)
                  }
                >
                  <ArrowUpFromLine className="h-4 w-4" />
                  Review Withdrawal
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="lg:col-span-2">
            <WalletSummaryPanel
              wallet={selectedWallet}
              amount={amount}
              direction="debit"
              idempotencyKey={idempotencyKey}
              notice="Simulated withdrawal for ledger demonstration. Balance is verified atomically under a database row lock."
            />
          </div>
        </div>
      )}

      {selectedWallet && (
        <ConfirmationDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title="Confirm Withdrawal"
          description="Review the withdrawal details before debiting your wallet."
          details={[
            { label: "Operation", value: "Withdrawal" },
            {
              label: "Source Wallet",
              value: `${selectedWallet.currency} (${selectedWallet.id})`,
              mono: true,
            },
            {
              label: "Amount",
              value: formatMoney(amount.trim(), selectedWallet.currency),
            },
            { label: "Description", value: description.trim() || "—" },
          ]}
          confirmLabel="Confirm Withdrawal"
          onConfirm={handleConfirm}
          loading={submitting}
        />
      )}
    </div>
  );
}

export default function WithdrawPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-12 w-56" />
          <div className="grid gap-6 lg:grid-cols-5">
            <Skeleton className="h-80 lg:col-span-3" />
            <Skeleton className="h-64 lg:col-span-2" />
          </div>
        </div>
      }
    >
      <WithdrawContent />
    </Suspense>
  );
}
