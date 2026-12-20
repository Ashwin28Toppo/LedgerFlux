package com.ledgerflux.wallet.dto;

import com.ledgerflux.wallet.domain.ExecutionAttemptStatus;
import com.ledgerflux.wallet.domain.PaymentExecutionAttempt;
import com.ledgerflux.wallet.domain.PaymentKind;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record PaymentExecutionResponse(
        UUID id,
        PaymentKind paymentKind,
        UUID scheduledTransferId,
        UUID recurringScheduleId,
        int occurrenceNumber,
        UUID sourceWalletId,
        UUID targetWalletId,
        BigDecimal amount,
        String currency,
        String description,
        Instant scheduledFor,
        ExecutionAttemptStatus status,
        UUID ledgerTransactionId,
        int attemptCount,
        String failureCode,
        String failureReason,
        Instant executedAt,
        Instant createdAt,
        Instant updatedAt
) {
    public static PaymentExecutionResponse from(PaymentExecutionAttempt entity) {
        return new PaymentExecutionResponse(
                entity.getId(),
                entity.getPaymentKind(),
                entity.getScheduledTransferId(),
                entity.getRecurringScheduleId(),
                entity.getOccurrenceNumber(),
                entity.getSourceWalletId(),
                entity.getTargetWalletId(),
                entity.getAmount(),
                entity.getCurrency(),
                entity.getDescription(),
                entity.getScheduledFor(),
                entity.getStatus(),
                entity.getLedgerTransactionId(),
                entity.getAttemptCount(),
                entity.getFailureCode(),
                entity.getFailureReason(),
                entity.getExecutedAt(),
                entity.getCreatedAt(),
                entity.getUpdatedAt()
        );
    }
}
