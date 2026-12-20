package com.ledgerflux.wallet.dto;

import com.ledgerflux.wallet.domain.RecurringFrequency;
import com.ledgerflux.wallet.domain.RecurringPaymentSchedule;
import com.ledgerflux.wallet.domain.RecurringScheduleStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record RecurringScheduleResponse(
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
        Instant nextExecutionAt,
        Instant lastExecutionAt,
        int occurrenceCount,
        RecurringScheduleStatus status,
        Instant cancelledAt,
        Instant createdAt,
        Instant updatedAt
) {
    public static RecurringScheduleResponse from(RecurringPaymentSchedule entity) {
        return new RecurringScheduleResponse(
                entity.getId(),
                entity.getUserId(),
                entity.getSourceWalletId(),
                entity.getTargetWalletId(),
                entity.getAmount(),
                entity.getCurrency(),
                entity.getFrequency(),
                entity.getDescription(),
                entity.getStartAt(),
                entity.getEndAt(),
                entity.getNextExecutionAt(),
                entity.getLastExecutionAt(),
                entity.getOccurrenceCount(),
                entity.getStatus(),
                entity.getCancelledAt(),
                entity.getCreatedAt(),
                entity.getUpdatedAt()
        );
    }
}
