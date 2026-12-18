package com.ledgerflux.common.web;

/**
 * Standard HTTP header constants shared across LedgerFlux services.
 */
public final class CorrelationHeaders {

    public static final String CORRELATION_ID = "X-Correlation-Id";
    public static final String IDEMPOTENCY_KEY = "Idempotency-Key";
    public static final String IDEMPOTENT_REPLAYED = "X-Idempotent-Replayed";

    private CorrelationHeaders() {
    }
}
