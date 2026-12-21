"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import {
  Globe2,
  Loader2,
  Plus,
  RefreshCw,
  Wallet,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { WalletCard } from "@/components/finance/WalletCard";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { FormField } from "@/components/ui/form-field";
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

  const activeCount = useMemo(
    () => wallets.filter((w) => w.status === "ACTIVE").length,
    [wallets]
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
      const created = await walletApi.createWallet({
        currency: selectedCurrency,
      });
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
      <PageHeader
        title="My Wallets"
        description="Manage your multi-currency accounts. One wallet is permitted per ISO-4217 currency."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={loadWallets}
              disabled={loading}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
            <Button
              onClick={handleOpenCreate}
              disabled={availableCurrencies.length === 0 && !loading}
              size="sm"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Wallet
            </Button>
          </>
        }
      />

      {error && <ErrorState message={error} onRetry={loadWallets} />}

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-11 w-full rounded-xl" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Skeleton className="h-56 rounded-xl" />
            <Skeleton className="h-56 rounded-xl" />
            <Skeleton className="h-56 rounded-xl" />
          </div>
        </div>
      ) : wallets.length === 0 ? (
        <Card>
          <EmptyState
            icon={Wallet}
            title="No wallets found"
            description="Create a wallet in USD, EUR, GBP, or another supported ISO-4217 currency to begin."
            action={
              <Button onClick={handleOpenCreate} size="sm">
                <Plus className="h-3.5 w-3.5" />
                Create Wallet
              </Button>
            }
            className="m-4"
          />
        </Card>
      ) : (
        <div className="space-y-5">
          {/* Compact Multi-Currency Coverage Bar (replaces repetitive KPI cards) */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3 shadow-[var(--shadow-card)]">
            <div className="flex items-center gap-2.5 text-xs text-secondary">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-emerald/25 bg-emerald-soft text-emerald">
                <Globe2 className="h-3.5 w-3.5" />
              </span>
              <span>
                <strong className="font-semibold text-primary">
                  {activeCount}
                </strong>{" "}
                active {activeCount === 1 ? "account" : "accounts"} ·{" "}
                <strong className="font-semibold text-primary">
                  {availableCurrencies.length}
                </strong>{" "}
                additional currencies available
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {wallets.map((w) => (
                <span
                  key={w.id}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-subtle/60 px-2 py-0.5 text-[11px] font-semibold text-primary"
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      w.status === "ACTIVE" ? "bg-emerald" : "bg-muted"
                    }`}
                  />
                  {w.currency}
                </span>
              ))}
            </div>
          </div>

          {/* Multi-Currency Wallet Grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {wallets.map((wallet) => (
              <WalletCard key={wallet.id} wallet={wallet} />
            ))}

            {availableCurrencies.length > 0 && (
              <button
                type="button"
                onClick={handleOpenCreate}
                className="group flex min-h-[210px] flex-col items-center justify-center rounded-xl border border-dashed border-border-strong/80 bg-subtle/20 p-6 text-center transition-all duration-150 hover:border-emerald/60 hover:bg-emerald-soft/25 cursor-pointer"
              >
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface text-secondary transition-colors group-hover:border-emerald/30 group-hover:text-emerald">
                  <Plus className="h-5 w-5" />
                </div>
                <p className="text-sm font-semibold text-primary">
                  Add Currency Account
                </p>
                <p className="mt-1 max-w-[220px] text-xs text-secondary">
                  Open another ISO-4217 wallet ({availableCurrencies.slice(0, 3).map((c) => c.code).join(", ")}
                  {availableCurrencies.length > 3 ? "…" : ""})
                </p>
              </button>
            )}
          </div>
        </div>
      )}

      <Dialog
        open={createOpen}
        onOpenChange={(next) => !creating && setCreateOpen(next)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Wallet</DialogTitle>
            <DialogDescription>
              Select an ISO-4217 currency. Duplicate wallets for the same
              currency are not permitted.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateWallet} className="mt-3 space-y-4">
            {createError && <ErrorState message={createError} />}

            <FormField
              id="currency"
              label="Currency (ISO-4217)"
              description="Wallet currency cannot be changed after creation."
              required
            >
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
            </FormField>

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
                disabled={
                  creating ||
                  availableCurrencies.length === 0 ||
                  !selectedCurrency
                }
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
        <div className="space-y-5">
          <Skeleton className="h-12 w-64" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Skeleton className="h-56 rounded-xl" />
            <Skeleton className="h-56 rounded-xl" />
            <Skeleton className="h-56 rounded-xl" />
          </div>
        </div>
      }
    >
      <WalletsContent />
    </Suspense>
  );
}
