package com.ledgerflux.wallet.scheduler;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "ledgerflux.scheduler")
public record PaymentSchedulerProperties(
        boolean enabled,
        long pollIntervalMs,
        int batchSize,
        long staleLockTimeoutMs,
        int maxTransientAttempts
) {
    public PaymentSchedulerProperties {
        if (pollIntervalMs <= 0) {
            pollIntervalMs = 5000L;
        }
        if (batchSize <= 0) {
            batchSize = 25;
        }
        if (staleLockTimeoutMs <= 0) {
            staleLockTimeoutMs = 60000L;
        }
        if (maxTransientAttempts <= 0) {
            maxTransientAttempts = 3;
        }
    }
}
