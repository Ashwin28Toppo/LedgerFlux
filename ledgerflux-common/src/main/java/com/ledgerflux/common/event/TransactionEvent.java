package com.ledgerflux.common.event;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * Canonical financial transaction event published via the transactional outbox.
 */
public record TransactionEvent(
        UUID eventId,
        TransactionEventType eventType,
        Instant occurredAt,
        UUID transactionId,
        String transactionType,
        UUID sourceWalletId,
        UUID targetWalletId,
        UUID sourceUserId,
        UUID targetUserId,
        BigDecimal amount,
        String currency,
        String description,
        String idempotencyKey,
        String correlationId,
        String failureReason
) {
    /**
     * Backward-compatible constructor for completed transaction events without a failure reason.
     */
    public TransactionEvent(
            UUID eventId,
            TransactionEventType eventType,
            Instant occurredAt,
            UUID transactionId,
            String transactionType,
            UUID sourceWalletId,
            UUID targetWalletId,
            UUID sourceUserId,
            UUID targetUserId,
            BigDecimal amount,
            String currency,
            String description,
            String idempotencyKey,
            String correlationId
    ) {
        this(
                eventId,
                eventType,
                occurredAt,
                transactionId,
                transactionType,
                sourceWalletId,
                targetWalletId,
                sourceUserId,
                targetUserId,
                amount,
                currency,
                description,
                idempotencyKey,
                correlationId,
                null
        );
    }
}
