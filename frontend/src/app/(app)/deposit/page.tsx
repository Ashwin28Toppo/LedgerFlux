"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Info } from "lucide-react";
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

function DepositContent() {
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
      ? validateTransactionAmount(amount, selectedWallet.currency)
      : null;

  const handleReview = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!selectedWallet) {
      setFormError("Please select an active wallet");
      return;
    }
    const amtErr = validateTransactionAmount(amount, selectedWallet.currency);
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
    if (validateTransactionAmount(amount, selectedWallet.currency) !== null) {
      setConfirmOpen(false);
      return;
    }
    setSubmitting(true);
    try {
      const tx = await walletApi.deposit(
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
      toast.success("Deposit completed");
    } catch (err) {
      setConfirmOpen(false);
      const msg =
        err instanceof LedgerFluxApiError ? err.message : "Deposit failed";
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
            Create an active wallet before depositing simulated funds.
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
          title="Simulated Deposit Completed"
          transaction={receipt.tx}
          updatedWallet={receipt.wallet}
          onReset={handleReset}
          resetLabel="Make Another Deposit"
        />
      </div>
    );
  }

  const precision = selectedWallet
    ? getFractionDigits(selectedWallet.currency)
    : 2;

  return (
    <div className="max-w-xl space-y-4">
      <div className="flex items-start gap-2.5 rounded-md border border-border bg-subtle/60 px-3.5 py-2.5 text-xs text-secondary">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald" />
        <span>
          <strong className="font-medium text-primary">Simulated Funds:</strong>{" "}
          Deposits in LedgerFlux are simulated for ledger testing and do not represent real bank transfers or card charges.
        </span>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Add Money</CardTitle>
          <CardDescription>
            Credit simulated funds into one of your active wallets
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
              <Label htmlFor="wallet">Destination Wallet</Label>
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
                      {w.currency} Wallet — Balance:{" "}
                      {formatMoney(w.balance, w.currency)}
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
                  placeholder={precision === 0 ? "1000" : `0.${"0".repeat(precision)}`}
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
                placeholder="e.g., Initial funding"
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  setIdempotencyKey(generateUuid());
                }}
              />
            </div>

            <Button type="submit" className="w-full" disabled={submitting}>
              Review Deposit
            </Button>
          </form>
        </CardContent>
      </Card>

      {selectedWallet && confirmOpen && !liveAmountError && (
        <ConfirmationDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title="Confirm Simulated Deposit"
          description="Verify the deposit details before submitting."
          details={[
            { label: "Destination Wallet", value: selectedWallet.id, mono: true },
            { label: "Currency", value: selectedWallet.currency },
            {
              label: "Deposit Amount",
              value: formatMoney(amount.trim(), selectedWallet.currency),
            },
            ...(description.trim()
              ? [{ label: "Description", value: description.trim() }]
              : []),
          ]}
          confirmLabel="Confirm Deposit"
          onConfirm={handleConfirm}
          loading={submitting}
        />
      )}
    </div>
  );
}

export default function DepositPage() {
  return (
    <Suspense fallback={<Skeleton className="h-80 max-w-xl" />}>
      <DepositContent />
    </Suspense>
  );
}
