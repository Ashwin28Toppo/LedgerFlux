package com.ledgerflux.wallet.scheduler;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@EnableConfigurationProperties(PaymentSchedulerProperties.class)
public class PaymentScheduler {

    private static final Logger log = LoggerFactory.getLogger(PaymentScheduler.class);

    private final PaymentSchedulerProperties properties;
    private final RecurringOccurrenceMaterializer materializer;
    private final PaymentExecutionWorker executionWorker;

    public PaymentScheduler(
            PaymentSchedulerProperties properties,
            RecurringOccurrenceMaterializer materializer,
            PaymentExecutionWorker executionWorker) {
        this.properties = properties;
        this.materializer = materializer;
        this.executionWorker = executionWorker;
    }

    @Scheduled(fixedDelayString = "${ledgerflux.scheduler.poll-interval-ms:5000}")
    public void tick() {
        if (!properties.enabled()) {
            return;
        }
        try {
            materializer.materializeDueOccurrences();
            executionWorker.processDueAttempts();
        } catch (Exception ex) {
            log.error("Payment scheduler tick failed", ex);
        }
    }
}
