package com.ledgerflux.wallet.domain;

public enum ExecutionAttemptStatus {
    SCHEDULED,
    PROCESSING,
    COMPLETED,
    FAILED,
    CANCELLED
}
