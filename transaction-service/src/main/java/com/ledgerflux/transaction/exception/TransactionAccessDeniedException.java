package com.ledgerflux.transaction.exception;

import java.util.UUID;

public class TransactionAccessDeniedException extends RuntimeException {

    public TransactionAccessDeniedException(UUID transactionId) {
        super("Access denied for transaction: " + transactionId);
    }
}
