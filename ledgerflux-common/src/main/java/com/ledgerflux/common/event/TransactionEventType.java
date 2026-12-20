package com.ledgerflux.common.event;

/**
 * Financial domain event types emitted onto Kafka by wallet-service.
 */
public enum TransactionEventType {
    DEPOSIT_COMPLETED,
    WITHDRAWAL_COMPLETED,
    TRANSFER_COMPLETED,
    TRANSFER_FAILED
}
