"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ConfirmationDialog } from "@/components/finance/ConfirmationDialog";
import { MoneyDisplay } from "@/components/finance/MoneyDisplay";
import { TransactionReceiptCard } from "@/components/finance/TransactionReceiptCard";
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
import { LedgerFluxApiError, walletApi } from "@/lib/api-client";
import {
  formatMoney,
  getFractionDigits,
  validateTransactionAmount,
} from "@/lib/money";
import type { TransactionResponse, WalletResponse } from "@/lib/types/api";
import { generateUuid } from "@/lib/utils";

export default function WithdrawPage() {
  const [wallets, setWallets] = useState<WalletResponse[]>([]);
  const [loadingWallets, setLoadingWallets] = useState(true);
  const [walletId, setWalletId] = useState("");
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
          err instanceof LedgerFluxApiError ? err.message : "Failed to load wallets"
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
      const updated = await walletApi.getWallet(selectedWallet.id).catch(() => null);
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

  if (loadingWallets) {
    return <Skeleton className="h-80 max-w-xl" />;
  }

  if (wallets.length === 0) {
    return (
      <Card className="max-w-xl">
        <CardContent className="py-10 text-center">
          <p className="text-sm font-medium text-primary">
            No active wallets available
          </p>
          <p className="mt-1 text-xs text-secondary">
            Create an active wallet before withdrawing funds.
          </p>
          <Button asChild size="sm" className="mt-4">
            <Link href="/wallets?create=1">Create Wallet</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (receipt) {
    return (
      <div className="max-w-xl">
        <TransactionReceiptCard
          title="Withdrawal Completed"
          transaction={receipt.tx}
          updatedWallet={receipt.wallet}
          onReset={handleReset}
          resetLabel="Make Another Withdrawal"
        />
      </div>
    );
  }

  const precision = selectedWallet
    ? getFractionDigits(selectedWallet.currency)
    : 2;

  return (
    <div className="max-w-xl">
      <Card>
        <CardHeader>
          <CardTitle>Withdraw Money</CardTitle>
          <CardDescription>
            Debit funds from one of your active wallets
          </CardDescription>
        </CardHeader>
        <CardContent>
          {formError && (
            <div className="mb-4 rounded-md border border-[#dc2626]/30 bg-[#fee2e2]/60 px-3 py-2 text-xs text-[#b91c1c] dark:bg-[#dc2626]/10 dark:text-[#f87171]">
              {formError}
            </div>
          )}

          <form onSubmit={handleReview} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="wallet">Source Wallet</Label>
              <Select
                value={walletId}
                onValueChange={(val) => {
                  setWalletId(val);
                  setFormError(null);
                  setIdempotencyKey(generateUuid());
                }}
              >
                <SelectTrigger id="wallet">
                  <SelectValue placeholder="Select a wallet" />
                </SelectTrigger>
                <SelectContent>
                  {wallets.map((w) => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.currency} Wallet — Available:{" "}
                      {formatMoney(w.balance, w.currency)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedWallet && (
                <p className="text-xs text-secondary">
                  Available balance:{" "}
                  <MoneyDisplay
                    amount={selectedWallet.balance}
                    currency={selectedWallet.currency}
                    className="text-primary"
                  />
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="amount">
                Amount {selectedWallet ? `(${selectedWallet.currency})` : ""}
              </Label>
              <div className="relative">
                <Input
                  id="amount"
                  type="text"
                  inputMode="decimal"
                  placeholder={precision === 0 ? "100" : `0.${"0".repeat(precision)}`}
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    setFormError(null);
                    setIdempotencyKey(generateUuid());
                  }}
                  aria-invalid={Boolean(liveAmountError || formError)}
                  className="pr-14 tabular-nums"
                />
                {selectedWallet && (
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-secondary">
                    {selectedWallet.currency}
                  </span>
                )}
              </div>
              {liveAmountError ? (
                <p className="text-xs text-[#dc2626]">{liveAmountError}</p>
              ) : (
                <p className="text-[11px] text-secondary">
                  Up to {precision} decimal place{precision === 1 ? "" : "s"} allowed.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="description">Description (optional)</Label>
              <Input
                id="description"
                type="text"
                maxLength={255}
                placeholder="e.g., Cash out"
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  setIdempotencyKey(generateUuid());
                }}
              />
            </div>

            <Button type="submit" className="w-full" disabled={submitting}>
              Review Withdrawal
            </Button>
          </form>
        </CardContent>
      </Card>

      {selectedWallet && confirmOpen && !liveAmountError && (
        <ConfirmationDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title="Confirm Withdrawal"
          description="This action will debit the selected wallet."
          details={[
            { label: "Source Wallet", value: selectedWallet.id, mono: true },
            {
              label: "Available Balance",
              value: formatMoney(selectedWallet.balance, selectedWallet.currency),
            },
            {
              label: "Withdrawal Amount",
              value: formatMoney(amount.trim(), selectedWallet.currency),
            },
            ...(description.trim()
              ? [{ label: "Description", value: description.trim() }]
              : []),
          ]}
          confirmLabel="Confirm Withdrawal"
          onConfirm={handleConfirm}
          loading={submitting}
          warningText="Withdrawals are immediately debited from your available wallet balance."
        />
      )}
    </div>
  );
}
