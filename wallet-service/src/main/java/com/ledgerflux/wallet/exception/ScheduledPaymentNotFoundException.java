package com.ledgerflux.wallet.exception;

public class ScheduledPaymentNotFoundException extends RuntimeException {
    public ScheduledPaymentNotFoundException(String message) {
        super(message);
    }
}
