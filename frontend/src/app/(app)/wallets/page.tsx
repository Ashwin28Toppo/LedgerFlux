"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Loader2, Plus, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { WalletCard } from "@/components/finance/WalletCard";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { SUPPORTED_CURRENCIES } from "@/lib/money";
import type { WalletResponse } from "@/lib/types/api";

function WalletsContent() {
  const searchParams = useSearchParams();
  const [wallets, setWallets] = useState<WalletResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(
    searchParams.get("create") === "1"
  );
  const [selectedCurrency, setSelectedCurrency] = useState<string>("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const loadWallets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await walletApi.listWallets();
      setWallets(data);
    } catch (err) {
      setError(
        err instanceof LedgerFluxApiError
          ? err.message
          : "Failed to load wallets"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    walletApi
      .listWallets()
      .then((data) => {
        if (active) setWallets(data);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof LedgerFluxApiError
            ? err.message
            : "Failed to load wallets"
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const ownedCurrencies = useMemo(
    () => new Set(wallets.map((w) => w.currency.toUpperCase())),
    [wallets]
  );

  const availableCurrencies = useMemo(
    () => SUPPORTED_CURRENCIES.filter((c) => !ownedCurrencies.has(c.code)),
    [ownedCurrencies]
  );

  const handleOpenCreate = () => {
    setCreateError(null);
    setSelectedCurrency(availableCurrencies[0]?.code ?? "");
    setCreateOpen(true);
  };

  const handleCreateWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCurrency) {
      setCreateError("Please select a currency");
      return;
    }
    if (ownedCurrencies.has(selectedCurrency)) {
      setCreateError(`You already have a ${selectedCurrency} wallet`);
      return;
    }

    setCreating(true);
    setCreateError(null);
    try {
      const created = await walletApi.createWallet({ currency: selectedCurrency });
      setWallets((prev) => [...prev, created]);
      setCreateOpen(false);
      toast.success(`${created.currency} wallet created`);
    } catch (err) {
      const msg =
        err instanceof LedgerFluxApiError
          ? err.message
          : "Unable to create wallet";
      setCreateError(msg);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-primary">
            My Wallets
          </h2>
          <p className="text-xs text-secondary mt-0.5">
            One wallet per ISO-4217 currency. Click a Wallet ID to copy it for transfers.
          </p>
        </div>

        <Button
          onClick={handleOpenCreate}
          disabled={availableCurrencies.length === 0 && !loading}
          size="sm"
        >
          <Plus className="h-4 w-4" />
          Create Wallet
        </Button>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-md border border-[#dc2626]/30 bg-[#fee2e2]/60 px-4 py-3 text-xs text-[#b91c1c] dark:bg-[#dc2626]/10 dark:text-[#f87171]">
          <span>{error}</span>
          <Button variant="outline" size="sm" onClick={loadWallets}>
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </Button>
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-36" />
          <Skeleton className="h-36" />
          <Skeleton className="h-36" />
        </div>
      ) : wallets.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <p className="text-sm font-medium text-primary">No wallets found</p>
            <p className="mt-1 text-xs text-secondary">
              Create a wallet in USD, EUR, GBP, or another supported ISO-4217 currency.
            </p>
            <Button onClick={handleOpenCreate} size="sm" className="mt-4">
              <Plus className="h-4 w-4" />
              Create Wallet
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {wallets.map((wallet) => (
            <WalletCard key={wallet.id} wallet={wallet} />
          ))}
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={(next) => !creating && setCreateOpen(next)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Wallet</DialogTitle>
            <DialogDescription>
              Select an ISO-4217 currency. Duplicate wallets for the same currency are not permitted.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateWallet} className="mt-3 space-y-4">
            {createError && (
              <div className="rounded-md border border-[#dc2626]/30 bg-[#fee2e2]/60 px-3 py-2 text-xs text-[#b91c1c] dark:bg-[#dc2626]/10 dark:text-[#f87171]">
                {createError}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="currency">Currency (ISO-4217)</Label>
              {availableCurrencies.length === 0 ? (
                <p className="text-xs text-secondary">
                  You already hold wallets for all listed currencies.
                </p>
              ) : (
                <Select
                  value={selectedCurrency}
                  onValueChange={setSelectedCurrency}
                >
                  <SelectTrigger id="currency">
                    <SelectValue placeholder="Select currency" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableCurrencies.map((c) => (
                      <SelectItem key={c.code} value={c.code}>
                        {c.code} — {c.name} ({c.fractionDigits} decimals)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
                disabled={creating}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={creating || availableCurrencies.length === 0 || !selectedCurrency}
              >
                {creating && <Loader2 className="h-4 w-4 animate-spin" />}
                {creating ? "Creating..." : "Create Wallet"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function WalletsPage() {
  return (
    <Suspense
      fallback={
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-36" />
          <Skeleton className="h-36" />
        </div>
      }
    >
      <WalletsContent />
    </Suspense>
  );
}
