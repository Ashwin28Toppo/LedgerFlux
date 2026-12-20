package com.ledgerflux.wallet.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "ledger_entries")
public class LedgerEntry {

    @Id
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @Column(name = "transaction_id", nullable = false, updatable = false)
    private UUID transactionId;

    @Enumerated(EnumType.STRING)
    @Column(name = "account_type", nullable = false, updatable = false, length = 32)
    private LedgerAccountType accountType;

    @Column(name = "wallet_id", updatable = false)
    private UUID walletId;

    @Column(name = "clearing_account", updatable = false, length = 64)
    private String clearingAccount;

    @Enumerated(EnumType.STRING)
    @Column(name = "entry_type", nullable = false, updatable = false, length = 16)
    private LedgerEntryType entryType;

    @Column(name = "amount", nullable = false, updatable = false, precision = 19, scale = 4)
    private BigDecimal amount;

    @Column(name = "currency", nullable = false, updatable = false, length = 3)
    private String currency;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected LedgerEntry() {
    }

    private LedgerEntry(
            UUID transactionId,
            LedgerAccountType accountType,
            UUID walletId,
            String clearingAccount,
            LedgerEntryType entryType,
            BigDecimal amount,
            String currency) {
        this.id = UUID.randomUUID();
        this.transactionId = transactionId;
        this.accountType = accountType;
        this.walletId = walletId;
        this.clearingAccount = clearingAccount;
        this.entryType = entryType;
        this.amount = amount;
        this.currency = currency;
        this.createdAt = Instant.now();
    }

    public static LedgerEntry walletEntry(
            UUID transactionId,
            UUID walletId,
            LedgerEntryType entryType,
            BigDecimal amount,
            String currency) {
        return new LedgerEntry(
                transactionId,
                LedgerAccountType.USER_WALLET,
                walletId,
                null,
                entryType,
                amount,
                currency
        );
    }

    public static LedgerEntry clearingEntry(
            UUID transactionId,
            LedgerAccountType clearingAccountType,
            LedgerEntryType entryType,
            BigDecimal amount,
            String currency) {
        if (clearingAccountType == LedgerAccountType.USER_WALLET) {
            throw new IllegalArgumentException("Clearing entry cannot use USER_WALLET account type");
        }
        String clearingName = clearingAccountType.name() + ":" + currency;
        return new LedgerEntry(
                transactionId,
                clearingAccountType,
                null,
                clearingName,
                entryType,
                amount,
                currency
        );
    }

    @PrePersist
    void onCreate() {
        if (this.id == null) {
            this.id = UUID.randomUUID();
        }
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
    }

    public UUID getId() {
        return id;
    }

    public UUID getTransactionId() {
        return transactionId;
    }

    public LedgerAccountType getAccountType() {
        return accountType;
    }

    public UUID getWalletId() {
        return walletId;
    }

    public String getClearingAccount() {
        return clearingAccount;
    }

    public LedgerEntryType getEntryType() {
        return entryType;
    }

    public BigDecimal getAmount() {
        return amount;
    }

    public String getCurrency() {
        return currency;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
