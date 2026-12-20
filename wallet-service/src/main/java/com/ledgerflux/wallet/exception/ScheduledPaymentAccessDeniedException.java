package com.ledgerflux.wallet.exception;

public class ScheduledPaymentAccessDeniedException extends RuntimeException {
    public ScheduledPaymentAccessDeniedException(String message) {
        super(message);
    }
}
