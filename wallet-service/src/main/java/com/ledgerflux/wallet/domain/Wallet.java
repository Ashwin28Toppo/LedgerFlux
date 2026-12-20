package com.ledgerflux.wallet.domain;

import com.ledgerflux.wallet.exception.InsufficientFundsException;
import com.ledgerflux.wallet.exception.WalletInactiveException;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "wallets")
public class Wallet {

    @Id
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @Column(name = "user_id", nullable = false, updatable = false)
    private UUID userId;

    @Column(name = "currency", nullable = false, updatable = false, length = 3)
    private String currency;

    @Column(name = "balance", nullable = false, precision = 19, scale = 4)
    private BigDecimal balance;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 32)
    private WalletStatus status;

    @Version
    @Column(name = "version", nullable = false)
    private Long version;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected Wallet() {
    }

    public Wallet(UUID id, UUID userId, String currency) {
        if (userId == null) {
            throw new IllegalArgumentException("userId must not be null");
        }
        this.id = id != null ? id : UUID.randomUUID();
        this.userId = userId;
        this.currency = MoneyValidator.validateCurrency(currency).getCurrencyCode();
        this.balance = MoneyValidator.zero();
        this.status = WalletStatus.ACTIVE;
        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        if (this.id == null) {
            this.id = UUID.randomUUID();
        }
        if (this.balance == null) {
            this.balance = MoneyValidator.zero();
        }
        if (this.status == null) {
            this.status = WalletStatus.ACTIVE;
        }
        if (this.createdAt == null) {
            this.createdAt = now;
        }
        this.updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public void credit(BigDecimal amount) {
        requireActive();
        BigDecimal normalized = requirePositiveAmount(amount);
        this.balance = this.balance.add(normalized);
        this.updatedAt = Instant.now();
    }

    public void debit(BigDecimal amount) {
        requireActive();
        BigDecimal normalized = requirePositiveAmount(amount);
        if (this.balance.compareTo(normalized) < 0) {
            throw new InsufficientFundsException(this.id, this.balance, normalized);
        }
        this.balance = this.balance.subtract(normalized);
        this.updatedAt = Instant.now();
    }

    public void requireActive() {
        if (this.status != WalletStatus.ACTIVE) {
            throw new WalletInactiveException(this.id, this.status);
        }
    }

    private BigDecimal requirePositiveAmount(BigDecimal amount) {
        if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Amount must be positive");
        }
        return amount;
    }

    public UUID getId() {
        return id;
    }

    public UUID getUserId() {
        return userId;
    }

    public String getCurrency() {
        return currency;
    }

    public BigDecimal getBalance() {
        return balance;
    }

    public WalletStatus getStatus() {
        return status;
    }

    public Long getVersion() {
        return version;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
