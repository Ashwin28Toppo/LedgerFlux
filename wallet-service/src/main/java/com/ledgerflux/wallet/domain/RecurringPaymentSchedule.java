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
@Table(name = "recurring_payment_schedules")
public class RecurringPaymentSchedule {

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

    @Enumerated(EnumType.STRING)
    @Column(name = "frequency", nullable = false, updatable = false, length = 16)
    private RecurringFrequency frequency;

    @Column(name = "description", updatable = false, length = 255)
    private String description;

    @Column(name = "start_at", nullable = false, updatable = false)
    private Instant startAt;

    @Column(name = "end_at", updatable = false)
    private Instant endAt;

    @Column(name = "next_execution_at")
    private Instant nextExecutionAt;

    @Column(name = "last_execution_at")
    private Instant lastExecutionAt;

    @Column(name = "occurrence_count", nullable = false)
    private int occurrenceCount;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 32)
    private RecurringScheduleStatus status;

    @Column(name = "idempotency_key", nullable = false, updatable = false, length = 128)
    private String idempotencyKey;

    @Column(name = "request_hash", nullable = false, updatable = false, length = 64)
    private String requestHash;

    @Column(name = "cancelled_at")
    private Instant cancelledAt;

    @Version
    @Column(name = "version", nullable = false)
    private Long version;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected RecurringPaymentSchedule() {
    }

    public RecurringPaymentSchedule(
            UUID id,
            UUID userId,
            UUID sourceWalletId,
            UUID targetWalletId,
            BigDecimal amount,
            String currency,
            RecurringFrequency frequency,
            String description,
            Instant startAt,
            Instant endAt,
            String idempotencyKey,
            String requestHash) {
        Instant now = Instant.now();
        this.id = id != null ? id : UUID.randomUUID();
        this.userId = userId;
        this.sourceWalletId = sourceWalletId;
        this.targetWalletId = targetWalletId;
        this.amount = amount;
        this.currency = currency;
        this.frequency = frequency;
        this.description = description;
        this.startAt = startAt;
        this.endAt = endAt;
        this.nextExecutionAt = startAt;
        this.occurrenceCount = 0;
        this.status = RecurringScheduleStatus.ACTIVE;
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
            this.status = RecurringScheduleStatus.ACTIVE;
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

    /**
     * Advances the schedule after materializing the current occurrence.
     * Computes the next occurrence from the original startAt anchor so month-end dates never drift.
     * Transitions to COMPLETED if the next occurrence exceeds endAt.
     */
    public int advanceAfterMaterializingOccurrence() {
        if (this.status != RecurringScheduleStatus.ACTIVE) {
            throw new InvalidPaymentStateException(
                    "Cannot advance recurring schedule in status " + this.status);
        }
        int materializedNumber = this.occurrenceCount + 1;
        this.occurrenceCount = materializedNumber;
        Instant candidateNext = RecurrenceCalculator.occurrenceAt(this.startAt, this.frequency, materializedNumber + 1);
        if (this.endAt != null && candidateNext.isAfter(this.endAt)) {
            this.nextExecutionAt = null;
            this.status = RecurringScheduleStatus.COMPLETED;
        } else {
            this.nextExecutionAt = candidateNext;
        }
        return materializedNumber;
    }

    public void recordExecutionAt(Instant executedAt) {
        if (executedAt != null && (this.lastExecutionAt == null || executedAt.isAfter(this.lastExecutionAt))) {
            this.lastExecutionAt = executedAt;
        }
    }

    public void cancel(Instant cancelledAt) {
        if (this.status != RecurringScheduleStatus.ACTIVE) {
            throw new InvalidPaymentStateException(
                    "Recurring payment schedule in status " + this.status + " cannot be cancelled");
        }
        this.status = RecurringScheduleStatus.CANCELLED;
        this.nextExecutionAt = null;
        this.cancelledAt = cancelledAt != null ? cancelledAt : Instant.now();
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

    public RecurringFrequency getFrequency() {
        return frequency;
    }

    public String getDescription() {
        return description;
    }

    public Instant getStartAt() {
        return startAt;
    }

    public Instant getEndAt() {
        return endAt;
    }

    public Instant getNextExecutionAt() {
        return nextExecutionAt;
    }

    public Instant getLastExecutionAt() {
        return lastExecutionAt;
    }

    public int getOccurrenceCount() {
        return occurrenceCount;
    }

    public RecurringScheduleStatus getStatus() {
        return status;
    }

    public String getIdempotencyKey() {
        return idempotencyKey;
    }

    public String getRequestHash() {
        return requestHash;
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
