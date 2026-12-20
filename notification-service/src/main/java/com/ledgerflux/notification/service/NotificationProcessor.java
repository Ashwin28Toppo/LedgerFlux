package com.ledgerflux.notification.service;

import com.ledgerflux.common.event.TransactionEvent;
import com.ledgerflux.notification.repository.ProcessedEventRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.time.Instant;

@Service
public class NotificationProcessor {

    private static final Logger log = LoggerFactory.getLogger(NotificationProcessor.class);

    private final ProcessedEventRepository processedEventRepository;
    private final NotificationDispatcher notificationDispatcher;
    private final TransactionTemplate transactionTemplate;

    public NotificationProcessor(
            ProcessedEventRepository processedEventRepository,
            NotificationDispatcher notificationDispatcher,
            TransactionTemplate transactionTemplate) {
        this.processedEventRepository = processedEventRepository;
        this.notificationDispatcher = notificationDispatcher;
        this.transactionTemplate = transactionTemplate;
    }

    public boolean process(TransactionEvent event) {
        validateEvent(event);
        Boolean processed = transactionTemplate.execute(status -> {
            int claimed = processedEventRepository.tryClaimEvent(
                    event.eventId(),
                    event.eventType().name(),
                    event.transactionId(),
                    Instant.now()
            );
            if (claimed == 0) {
                log.info("Duplicate notification event ignored eventId={} transactionId={}",
                        event.eventId(), event.transactionId());
                return false;
            }
            notificationDispatcher.dispatch(event);
            return true;
        });
        return Boolean.TRUE.equals(processed);
    }

    private static void validateEvent(TransactionEvent event) {
        if (event == null
                || event.eventId() == null
                || event.transactionId() == null
                || event.eventType() == null
                || event.amount() == null
                || event.amount().compareTo(BigDecimal.ZERO) <= 0
                || event.currency() == null
                || event.currency().isBlank()) {
            throw new IllegalArgumentException("Invalid TransactionEvent payload for notification");
        }
    }
}
