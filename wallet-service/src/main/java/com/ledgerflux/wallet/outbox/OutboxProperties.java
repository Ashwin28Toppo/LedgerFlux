package com.ledgerflux.wallet.outbox;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "ledgerflux.outbox")
public record OutboxProperties(
        boolean enabled,
        int batchSize,
        long pollIntervalMs,
        int maxRetries,
        long initialBackoffMs
) {
    public OutboxProperties {
        if (batchSize <= 0) {
            batchSize = 50;
        }
        if (pollIntervalMs <= 0) {
            pollIntervalMs = 2000L;
        }
        if (maxRetries <= 0) {
            maxRetries = 10;
        }
        if (initialBackoffMs <= 0) {
            initialBackoffMs = 1000L;
        }
    }
}
