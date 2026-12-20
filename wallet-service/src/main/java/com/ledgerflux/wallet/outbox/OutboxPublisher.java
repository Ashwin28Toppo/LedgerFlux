package com.ledgerflux.wallet.outbox;

import com.ledgerflux.wallet.domain.OutboxEvent;
import com.ledgerflux.wallet.repository.OutboxEventRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.util.List;
import java.util.concurrent.TimeUnit;

@Component
@EnableConfigurationProperties(OutboxProperties.class)
public class OutboxPublisher {

    private static final Logger log = LoggerFactory.getLogger(OutboxPublisher.class);
    private static final long KAFKA_SEND_TIMEOUT_SECONDS = 5L;

    private final OutboxEventRepository outboxEventRepository;
    private final KafkaTemplate<String, String> kafkaTemplate;
    private final TransactionTemplate transactionTemplate;
    private final OutboxProperties properties;

    public OutboxPublisher(
            OutboxEventRepository outboxEventRepository,
            KafkaTemplate<String, String> kafkaTemplate,
            TransactionTemplate transactionTemplate,
            OutboxProperties properties) {
        this.outboxEventRepository = outboxEventRepository;
        this.kafkaTemplate = kafkaTemplate;
        this.transactionTemplate = transactionTemplate;
        this.properties = properties;
    }

    @Scheduled(fixedDelayString = "${ledgerflux.outbox.poll-interval-ms:2000}")
    public void scheduledPublish() {
        if (!properties.enabled()) {
            return;
        }
        publishPendingBatch();
    }

    public int publishPendingBatch() {
        Integer publishedCount = transactionTemplate.execute(status -> {
            List<OutboxEvent> batch = outboxEventRepository.claimPendingEvents(
                    Instant.now(), properties.batchSize()
            );
            if (batch.isEmpty()) {
                return 0;
            }
            int published = 0;
            for (OutboxEvent event : batch) {
                try {
                    kafkaTemplate.send(event.getTopic(), event.getPartitionKey(), event.getPayload())
                            .get(KAFKA_SEND_TIMEOUT_SECONDS, TimeUnit.SECONDS);
                    event.markPublished();
                    published++;
                } catch (Exception ex) {
                    if (ex instanceof InterruptedException) {
                        Thread.currentThread().interrupt();
                    }
                    log.warn("Failed to publish outbox event id={} topic={} retryCount={}: {}",
                            event.getId(), event.getTopic(), event.getRetryCount(), ex.getMessage());
                    event.recordFailure(ex.getMessage(), properties.maxRetries(), properties.initialBackoffMs());
                }
            }
            outboxEventRepository.saveAll(batch);
            return published;
        });
        return publishedCount != null ? publishedCount : 0;
    }
}
