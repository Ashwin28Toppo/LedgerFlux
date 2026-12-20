package com.ledgerflux.transaction.dto;

import java.time.Instant;
import java.util.UUID;

public record TransactionFilter(
        String transactionType,
        String currency,
        UUID walletId,
        Instant from,
        Instant to
) {
}
