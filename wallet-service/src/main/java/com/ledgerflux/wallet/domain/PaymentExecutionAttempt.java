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
@Table(name = "payment_execution_attempts")
public class PaymentExecutionAttempt {

    @Id
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_kind", nullable = false, updatable = false, length = 32)
    private PaymentKind paymentKind;

    @Column(name = "scheduled_transfer_id", updatable = false)
    private UUID scheduledTransferId;

    @Column(name = "recurring_schedule_id", updatable = false)
    private UUID recurringScheduleId;

    @Column(name = "occurrence_number", nullable = false, updatable = false)
    private int occurrenceNumber;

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

    @Column(name = "scheduled_for", nullable = false, updatable = false)
    private Instant scheduledFor;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 32)
    private ExecutionAttemptStatus status;

    @Column(name = "execution_idempotency_key", nullable = false, updatable = false, length = 128)
    private String executionIdempotencyKey;

    @Column(name = "ledger_transaction_id")
    private UUID ledgerTransactionId;

    @Column(name = "attempt_count", nullable = false)
    private int attemptCount;

    @Column(name = "failure_code", length = 64)
    private String failureCode;

    @Column(name = "failure_reason", length = 500)
    private String failureReason;

    @Column(name = "correlation_id", length = 64)
    private String correlationId;

    @Column(name = "processing_started_at")
    private Instant processingStartedAt;

    @Column(name = "executed_at")
    private Instant executedAt;

    @Version
    @Column(name = "version", nullable = false)
    private Long version;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected PaymentExecutionAttempt() {
    }

    public static PaymentExecutionAttempt forScheduledTransfer(ScheduledTransfer transfer, String correlationId) {
        return new PaymentExecutionAttempt(
                PaymentKind.SCHEDULED_TRANSFER,
                transfer.getId(),
                null,
                1,
                transfer.getUserId(),
                transfer.getSourceWalletId(),
                transfer.getTargetWalletId(),
                transfer.getAmount(),
                transfer.getCurrency(),
                transfer.getDescription(),
                transfer.getScheduledAt(),
                "sched:" + transfer.getId() + ":occ:1",
                correlationId
        );
    }

    public static PaymentExecutionAttempt forRecurringOccurrence(
            RecurringPaymentSchedule schedule,
            int occurrenceNumber,
            Instant scheduledFor,
            String correlationId) {
        return new PaymentExecutionAttempt(
                PaymentKind.RECURRING_PAYMENT,
                null,
                schedule.getId(),
                occurrenceNumber,
                schedule.getUserId(),
                schedule.getSourceWalletId(),
                schedule.getTargetWalletId(),
                schedule.getAmount(),
                schedule.getCurrency(),
                schedule.getDescription(),
                scheduledFor,
                "recur:" + schedule.getId() + ":occ:" + occurrenceNumber,
                correlationId
        );
    }

    private PaymentExecutionAttempt(
            PaymentKind paymentKind,
            UUID scheduledTransferId,
            UUID recurringScheduleId,
            int occurrenceNumber,
            UUID userId,
            UUID sourceWalletId,
            UUID targetWalletId,
            BigDecimal amount,
            String currency,
            String description,
            Instant scheduledFor,
            String executionIdempotencyKey,
            String correlationId) {
        Instant now = Instant.now();
        this.id = UUID.randomUUID();
        this.paymentKind = paymentKind;
        this.scheduledTransferId = scheduledTransferId;
        this.recurringScheduleId = recurringScheduleId;
        this.occurrenceNumber = occurrenceNumber;
        this.userId = userId;
        this.sourceWalletId = sourceWalletId;
        this.targetWalletId = targetWalletId;
        this.amount = amount;
        this.currency = currency;
        this.description = description;
        this.scheduledFor = scheduledFor;
        this.status = ExecutionAttemptStatus.SCHEDULED;
        this.executionIdempotencyKey = executionIdempotencyKey;
        this.attemptCount = 0;
        this.correlationId = correlationId;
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
            this.status = ExecutionAttemptStatus.SCHEDULED;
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

    public void claimForProcessing(Instant now) {
        if (this.status != ExecutionAttemptStatus.SCHEDULED && this.status != ExecutionAttemptStatus.PROCESSING) {
            throw new InvalidPaymentStateException(
                    "Cannot claim execution attempt in status " + this.status);
        }
        this.status = ExecutionAttemptStatus.PROCESSING;
        this.attemptCount += 1;
        this.processingStartedAt = now != null ? now : Instant.now();
    }

    public void markCompleted(UUID ledgerTransactionId, Instant executedAt) {
        if (this.status != ExecutionAttemptStatus.PROCESSING) {
            throw new InvalidPaymentStateException(
                    "Cannot complete execution attempt from status " + this.status);
        }
        this.status = ExecutionAttemptStatus.COMPLETED;
        this.ledgerTransactionId = ledgerTransactionId;
        this.executedAt = executedAt != null ? executedAt : Instant.now();
        this.failureCode = null;
        this.failureReason = null;
    }

    public void markFailed(String failureCode, String failureReason, Instant executedAt) {
        if (this.status != ExecutionAttemptStatus.PROCESSING) {
            throw new InvalidPaymentStateException(
                    "Cannot fail execution attempt from status " + this.status);
        }
        this.status = ExecutionAttemptStatus.FAILED;
        this.failureCode = failureCode;
        this.failureReason = truncateReason(failureReason);
        this.executedAt = executedAt != null ? executedAt : Instant.now();
    }

    public void cancel() {
        if (this.status != ExecutionAttemptStatus.SCHEDULED) {
            throw new InvalidPaymentStateException(
                    "Execution attempt in status " + this.status + " cannot be cancelled");
        }
        this.status = ExecutionAttemptStatus.CANCELLED;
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

    public PaymentKind getPaymentKind() {
        return paymentKind;
    }

    public UUID getScheduledTransferId() {
        return scheduledTransferId;
    }

    public UUID getRecurringScheduleId() {
        return recurringScheduleId;
    }

    public int getOccurrenceNumber() {
        return occurrenceNumber;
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

    public Instant getScheduledFor() {
        return scheduledFor;
    }

    public ExecutionAttemptStatus getStatus() {
        return status;
    }

    public String getExecutionIdempotencyKey() {
        return executionIdempotencyKey;
    }

    public UUID getLedgerTransactionId() {
        return ledgerTransactionId;
    }

    public int getAttemptCount() {
        return attemptCount;
    }

    public String getFailureCode() {
        return failureCode;
    }

    public String getFailureReason() {
        return failureReason;
    }

    public String getCorrelationId() {
        return correlationId;
    }

    public Instant getProcessingStartedAt() {
        return processingStartedAt;
    }

    public Instant getExecutedAt() {
        return executedAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
