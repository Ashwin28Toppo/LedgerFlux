package com.ledgerflux.transaction.domain;

import com.ledgerflux.common.event.TransactionEvent;
import com.ledgerflux.common.event.TransactionEventType;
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
@Table(name = "transaction_history")
public class TransactionHistory {

    @Id
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @Column(name = "event_id", nullable = false, updatable = false, unique = true)
    private UUID eventId;

    @Column(name = "transaction_id", nullable = false, updatable = false, unique = true)
    private UUID transactionId;

    @Enumerated(EnumType.STRING)
    @Column(name = "event_type", nullable = false, updatable = false, length = 64)
    private TransactionEventType eventType;

    @Column(name = "transaction_type", nullable = false, updatable = false, length = 32)
    private String transactionType;

    @Column(name = "status", nullable = false, updatable = false, length = 32)
    private String status;

    @Column(name = "source_wallet_id", updatable = false)
    private UUID sourceWalletId;

    @Column(name = "target_wallet_id", updatable = false)
    private UUID targetWalletId;

    @Column(name = "source_user_id", updatable = false)
    private UUID sourceUserId;

    @Column(name = "target_user_id", updatable = false)
    private UUID targetUserId;

    @Column(name = "amount", nullable = false, updatable = false, precision = 19, scale = 4)
    private BigDecimal amount;

    @Column(name = "currency", nullable = false, updatable = false, length = 3)
    private String currency;

    @Column(name = "description", updatable = false, length = 255)
    private String description;

    @Column(name = "idempotency_key", updatable = false, length = 128)
    private String idempotencyKey;

    @Column(name = "correlation_id", updatable = false, length = 64)
    private String correlationId;

    @Column(name = "occurred_at", nullable = false, updatable = false)
    private Instant occurredAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected TransactionHistory() {
    }

    public static TransactionHistory fromEvent(TransactionEvent event) {
        TransactionHistory entity = new TransactionHistory();
        entity.id = UUID.randomUUID();
        entity.eventId = event.eventId();
        entity.transactionId = event.transactionId();
        entity.eventType = event.eventType();
        entity.transactionType = event.transactionType();
        entity.status = "COMPLETED";
        entity.sourceWalletId = event.sourceWalletId();
        entity.targetWalletId = event.targetWalletId();
        entity.sourceUserId = event.sourceUserId();
        entity.targetUserId = event.targetUserId();
        entity.amount = event.amount();
        entity.currency = event.currency();
        entity.description = event.description();
        entity.idempotencyKey = event.idempotencyKey();
        entity.correlationId = event.correlationId();
        entity.occurredAt = event.occurredAt();
        entity.createdAt = Instant.now();
        return entity;
    }

    @PrePersist
    void onCreate() {
        if (this.id == null) {
            this.id = UUID.randomUUID();
        }
        if (this.status == null) {
            this.status = "COMPLETED";
        }
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
    }

    public boolean isVisibleTo(UUID userId) {
        return userId != null && (userId.equals(sourceUserId) || userId.equals(targetUserId));
    }

    public UUID getId() {
        return id;
    }

    public UUID getEventId() {
        return eventId;
    }

    public UUID getTransactionId() {
        return transactionId;
    }

    public TransactionEventType getEventType() {
        return eventType;
    }

    public String getTransactionType() {
        return transactionType;
    }

    public String getStatus() {
        return status;
    }

    public UUID getSourceWalletId() {
        return sourceWalletId;
    }

    public UUID getTargetWalletId() {
        return targetWalletId;
    }

    public UUID getSourceUserId() {
        return sourceUserId;
    }

    public UUID getTargetUserId() {
        return targetUserId;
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

    public String getIdempotencyKey() {
        return idempotencyKey;
    }

    public String getCorrelationId() {
        return correlationId;
    }

    public Instant getOccurredAt() {
        return occurredAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
