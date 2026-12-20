"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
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
  compareMoney,
  formatMoney,
  getFractionDigits,
  validateMonetaryAmount,
} from "@/lib/money";
import type { TransactionResponse, WalletResponse } from "@/lib/types/api";
import { generateUuid } from "@/lib/utils";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

  const sourceWallet = wallets.find((w) => w.id === sourceWalletId) ?? null;

  const handleReview = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!sourceWallet) {
      setFormError("Please select a source wallet");
      return;
    }

    const trimmedTarget = targetWalletId.trim();
    if (!UUID_REGEX.test(trimmedTarget)) {
      setFormError("Enter a valid recipient Wallet UUID");
      return;
    }

    if (trimmedTarget.toLowerCase() === sourceWallet.id.toLowerCase()) {
      setFormError("Source and recipient wallet IDs cannot be the same");
      return;
    }

    const amtErr = validateMonetaryAmount(amount, sourceWallet.currency);
    if (amtErr) {
      setFormError(amtErr);
      return;
    }

    if (compareMoney(amount.trim(), sourceWallet.balance) > 0) {
      setFormError(
        `Insufficient funds. Available balance is ${formatMoney(
          sourceWallet.balance,
          sourceWallet.currency
        )}.`
      );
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
      const updated = await walletApi.getWallet(sourceWallet.id).catch(() => null);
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

  if (loadingWallets) {
    return <Skeleton className="h-96 max-w-xl" />;
  }

  if (wallets.length === 0) {
    return (
      <Card className="max-w-xl">
        <CardContent className="py-10 text-center">
          <p className="text-sm font-medium text-primary">
            No active wallets available
          </p>
          <p className="mt-1 text-xs text-secondary">
            Create an active wallet before sending a transfer.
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
          title="Transfer Completed"
          transaction={receipt.tx}
          updatedWallet={receipt.wallet}
          onReset={handleReset}
          resetLabel="Send Another Transfer"
        />
      </div>
    );
  }

  const precision = sourceWallet
    ? getFractionDigits(sourceWallet.currency)
    : 2;

  return (
    <div className="max-w-xl">
      <Card>
        <CardHeader>
          <CardTitle>Transfer Money</CardTitle>
          <CardDescription>
            Send funds atomically to another wallet in the same currency ({sourceWallet?.currency ?? "ISO-4217"})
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
              <Label htmlFor="sourceWallet">Sender Wallet</Label>
              <Select
                value={sourceWalletId}
                onValueChange={(val) => {
                  setSourceWalletId(val);
                  setFormError(null);
                  setIdempotencyKey(generateUuid());
                }}
              >
                <SelectTrigger id="sourceWallet">
                  <SelectValue placeholder="Select sender wallet" />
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
              {sourceWallet && (
                <p className="text-xs text-secondary">
                  Available balance:{" "}
                  <MoneyDisplay
                    amount={sourceWallet.balance}
                    currency={sourceWallet.currency}
                    className="text-primary"
                  />
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="targetWalletId">Recipient Wallet ID (UUID)</Label>
              <Input
                id="targetWalletId"
                type="text"
                placeholder="e.g., 550e8400-e29b-41d4-a716-446655440000"
                value={targetWalletId}
                onChange={(e) => {
                  setTargetWalletId(e.target.value);
                  setIdempotencyKey(generateUuid());
                }}
                className="font-mono text-xs"
              />
              <p className="text-[11px] text-secondary">
                Recipient wallet must use the same currency ({sourceWallet?.currency ?? "—"}).
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="amount">
                Amount {sourceWallet ? `(${sourceWallet.currency})` : ""}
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
                    setIdempotencyKey(generateUuid());
                  }}
                  className="pr-14 tabular-nums"
                />
                {sourceWallet && (
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-secondary">
                    {sourceWallet.currency}
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="description">Description (optional)</Label>
              <Input
                id="description"
                type="text"
                maxLength={255}
                placeholder="e.g., Invoice settlement"
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  setIdempotencyKey(generateUuid());
                }}
              />
            </div>

            <Button type="submit" className="w-full" disabled={submitting}>
              Review Transfer
            </Button>
          </form>
        </CardContent>
      </Card>

      {sourceWallet && (
        <ConfirmationDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title="Confirm Transfer"
          description="Verify recipient wallet ID and amount before sending."
          details={[
            { label: "Sender Wallet", value: sourceWallet.id, mono: true },
            {
              label: "Recipient Wallet",
              value: targetWalletId.trim(),
              mono: true,
            },
            { label: "Currency", value: sourceWallet.currency },
            {
              label: "Transfer Amount",
              value: formatMoney(amount || "0", sourceWallet.currency),
            },
            ...(description.trim()
              ? [{ label: "Description", value: description.trim() }]
              : []),
          ]}
          confirmLabel="Send Transfer"
          onConfirm={handleConfirm}
          loading={submitting}
          warningText="Transfers are atomic and cannot be reversed once settled."
        />
      )}
    </div>
  );
}

export default function TransferPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 max-w-xl" />}>
      <TransferContent />
    </Suspense>
  );
}
