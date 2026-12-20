package com.ledgerflux.wallet.dto;

import com.ledgerflux.wallet.domain.LedgerTransaction;
import com.ledgerflux.wallet.domain.TransactionStatus;
import com.ledgerflux.wallet.domain.TransactionType;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record TransactionResponse(
        UUID transactionId,
        TransactionType transactionType,
        TransactionStatus status,
        UUID sourceWalletId,
        UUID targetWalletId,
        BigDecimal amount,
        String currency,
        String description,
        String idempotencyKey,
        Instant createdAt
) {
    public static TransactionResponse from(LedgerTransaction tx) {
        return new TransactionResponse(
                tx.getId(),
                tx.getTransactionType(),
                tx.getStatus(),
                tx.getSourceWalletId(),
                tx.getTargetWalletId(),
                tx.getAmount(),
                tx.getCurrency(),
                tx.getDescription(),
                tx.getIdempotencyKey(),
                tx.getCreatedAt()
        );
    }
}
