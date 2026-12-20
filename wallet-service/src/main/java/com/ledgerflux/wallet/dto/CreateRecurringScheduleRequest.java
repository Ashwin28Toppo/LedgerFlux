package com.ledgerflux.wallet.dto;

import com.ledgerflux.wallet.domain.RecurringFrequency;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record CreateRecurringScheduleRequest(
        @NotNull(message = "Source wallet ID is required")
        UUID sourceWalletId,

        @NotNull(message = "Target wallet ID is required")
        UUID targetWalletId,

        @NotNull(message = "Amount is required")
        @DecimalMin(value = "0.0001", message = "Amount must be greater than zero")
        BigDecimal amount,

        @NotBlank(message = "Currency is required")
        @Size(min = 3, max = 3, message = "Currency must be a 3-letter ISO-4217 code")
        String currency,

        @NotNull(message = "Frequency is required")
        RecurringFrequency frequency,

        @NotNull(message = "Start date/time is required")
        Instant startAt,

        Instant endAt,

        @Size(max = 255, message = "Description must not exceed 255 characters")
        String description
) {
}
