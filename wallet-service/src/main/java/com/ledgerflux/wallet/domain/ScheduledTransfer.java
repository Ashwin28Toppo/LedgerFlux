package com.ledgerflux.wallet.domain;

import com.ledgerflux.wallet.exception.InvalidPaymentStateException;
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
@Table(name = "scheduled_transfers")
public class ScheduledTransfer {

    @Id
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @Column(name = "user_id", nullable = false, updatable = false)
    private UUID userId;

    @Column(name = "source_wallet_id", nullable = false, updatable = false)
    private UUID sourceWalletId;

    @Column(name = "target_wallet_id", nullable = false, updatable = false)
    private UUID targetWalletId;

    @Column(name = "amount", nullable = false, updatable = false, precision = 19, scale = 4)
    private BigDecimal amount;

    @Column(name = "currency", nullable = false, updatable = false, length = 3)
    private String currency;

    @Column(name = "description", updatable = false, length = 255)
    private String description;

    @Column(name = "scheduled_at", nullable = false, updatable = false)
    private Instant scheduledAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 32)
    private ScheduledTransferStatus status;

    @Column(name = "idempotency_key", nullable = false, updatable = false, length = 128)
    private String idempotencyKey;

    @Column(name = "request_hash", nullable = false, updatable = false, length = 64)
    private String requestHash;

    @Column(name = "ledger_transaction_id")
    private UUID ledgerTransactionId;

    @Column(name = "failure_code", length = 64)
    private String failureCode;

    @Column(name = "failure_reason", length = 500)
    private String failureReason;

    @Column(name = "executed_at")
    private Instant executedAt;

    @Column(name = "cancelled_at")
    private Instant cancelledAt;

    @Version
    @Column(name = "version", nullable = false)
    private Long version;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected ScheduledTransfer() {
    }

    public ScheduledTransfer(
            UUID id,
            UUID userId,
            UUID sourceWalletId,
            UUID targetWalletId,
            BigDecimal amount,
            String currency,
            String description,
            Instant scheduledAt,
            String idempotencyKey,
            String requestHash) {
        Instant now = Instant.now();
        this.id = id != null ? id : UUID.randomUUID();
        this.userId = userId;
        this.sourceWalletId = sourceWalletId;
        this.targetWalletId = targetWalletId;
        this.amount = amount;
        this.currency = currency;
        this.description = description;
        this.scheduledAt = scheduledAt;
        this.status = ScheduledTransferStatus.SCHEDULED;
        this.idempotencyKey = idempotencyKey;
        this.requestHash = requestHash;
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        if (this.id == null) {
            this.id = UUID.randomUUID();
        }
        if (this.status == null) {
            this.status = ScheduledTransferStatus.SCHEDULED;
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

    public void markProcessing() {
        if (this.status != ScheduledTransferStatus.SCHEDULED) {
            throw new InvalidPaymentStateException(
                    "Cannot transition scheduled transfer from " + this.status + " to PROCESSING");
        }
        this.status = ScheduledTransferStatus.PROCESSING;
    }

    public void markCompleted(UUID ledgerTransactionId, Instant executedAt) {
        if (this.status != ScheduledTransferStatus.PROCESSING && this.status != ScheduledTransferStatus.SCHEDULED) {
            throw new InvalidPaymentStateException(
                    "Cannot transition scheduled transfer from " + this.status + " to COMPLETED");
        }
        this.status = ScheduledTransferStatus.COMPLETED;
        this.ledgerTransactionId = ledgerTransactionId;
        this.executedAt = executedAt != null ? executedAt : Instant.now();
        this.failureCode = null;
        this.failureReason = null;
    }

    public void markFailed(String failureCode, String failureReason, Instant executedAt) {
        if (this.status != ScheduledTransferStatus.PROCESSING && this.status != ScheduledTransferStatus.SCHEDULED) {
            throw new InvalidPaymentStateException(
                    "Cannot transition scheduled transfer from " + this.status + " to FAILED");
        }
        this.status = ScheduledTransferStatus.FAILED;
        this.failureCode = failureCode;
        this.failureReason = truncateReason(failureReason);
        this.executedAt = executedAt != null ? executedAt : Instant.now();
    }

    public void cancel(Instant cancelledAt) {
        if (this.status != ScheduledTransferStatus.SCHEDULED) {
            throw new InvalidPaymentStateException(
                    "Scheduled transfer in status " + this.status + " cannot be cancelled");
        }
        this.status = ScheduledTransferStatus.CANCELLED;
        this.cancelledAt = cancelledAt != null ? cancelledAt : Instant.now();
    }

    private static String truncateReason(String reason) {
        if (reason == null) {
            return null;
        }
        return reason.length() <= 500 ? reason : reason.substring(0, 500);
    }

    public UUID getId() {
        return id;
    }

    public UUID getUserId() {
        return userId;
    }

    public UUID getSourceWalletId() {
        return sourceWalletId;
    }

    public UUID getTargetWalletId() {
        return targetWalletId;
    }

    public BigDecimal getAmount() {
        return amount;
    }

    public String getCurrency() {
        return currency;
    }

    public String getDescription() {
        return description;
    }

    public Instant getScheduledAt() {
        return scheduledAt;
    }

    public ScheduledTransferStatus getStatus() {
        return status;
    }

    public String getIdempotencyKey() {
        return idempotencyKey;
    }

    public String getRequestHash() {
        return requestHash;
    }

    public UUID getLedgerTransactionId() {
        return ledgerTransactionId;
    }

    public String getFailureCode() {
        return failureCode;
    }

    public String getFailureReason() {
        return failureReason;
    }

    public Instant getExecutedAt() {
        return executedAt;
    }

    public Instant getCancelledAt() {
        return cancelledAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
