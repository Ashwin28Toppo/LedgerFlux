package com.ledgerflux.wallet.dto;

import com.ledgerflux.wallet.domain.ScheduledTransfer;
import com.ledgerflux.wallet.domain.ScheduledTransferStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record ScheduledTransferResponse(
        UUID id,
        UUID userId,
        UUID sourceWalletId,
        UUID targetWalletId,
        BigDecimal amount,
        String currency,
        String description,
        Instant scheduledAt,
        ScheduledTransferStatus status,
        UUID ledgerTransactionId,
        String failureCode,
        String failureReason,
        Instant executedAt,
        Instant cancelledAt,
        Instant createdAt,
        Instant updatedAt
) {
    public static ScheduledTransferResponse from(ScheduledTransfer entity) {
        return new ScheduledTransferResponse(
                entity.getId(),
                entity.getUserId(),
                entity.getSourceWalletId(),
                entity.getTargetWalletId(),
                entity.getAmount(),
                entity.getCurrency(),
                entity.getDescription(),
                entity.getScheduledAt(),
                entity.getStatus(),
                entity.getLedgerTransactionId(),
                entity.getFailureCode(),
                entity.getFailureReason(),
                entity.getExecutedAt(),
                entity.getCancelledAt(),
                entity.getCreatedAt(),
                entity.getUpdatedAt()
        );
    }
}
