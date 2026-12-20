package com.ledgerflux.wallet.dto;

public record TransactionResult(
        TransactionResponse response,
        boolean replayed
) {
}
