package com.ledgerflux.transaction.dto;

import com.ledgerflux.common.event.TransactionEventType;
import com.ledgerflux.transaction.domain.TransactionHistory;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record TransactionHistoryResponse(
        UUID transactionId,
        UUID eventId,
        TransactionEventType eventType,
        String transactionType,
        String status,
        UUID sourceWalletId,
        UUID targetWalletId,
        UUID sourceUserId,
        UUID targetUserId,
        BigDecimal amount,
        String currency,
        String description,
        String correlationId,
        Instant occurredAt,
        Instant createdAt
) {
    public static TransactionHistoryResponse from(TransactionHistory entity) {
        return new TransactionHistoryResponse(
                entity.getTransactionId(),
                entity.getEventId(),
                entity.getEventType(),
                entity.getTransactionType(),
                entity.getStatus(),
                entity.getSourceWalletId(),
                entity.getTargetWalletId(),
                entity.getSourceUserId(),
                entity.getTargetUserId(),
                entity.getAmount(),
                entity.getCurrency(),
                entity.getDescription(),
                entity.getCorrelationId(),
                entity.getOccurredAt(),
                entity.getCreatedAt()
        );
    }
}
