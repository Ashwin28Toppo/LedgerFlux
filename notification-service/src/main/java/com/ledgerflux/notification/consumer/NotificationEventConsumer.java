package com.ledgerflux.notification.consumer;

import com.ledgerflux.common.event.TransactionEvent;
import com.ledgerflux.notification.service.NotificationProcessor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

@Component
public class NotificationEventConsumer {

    private static final Logger log = LoggerFactory.getLogger(NotificationEventConsumer.class);

    private final NotificationProcessor notificationProcessor;
    private final JsonMapper jsonMapper;

    public NotificationEventConsumer(
            NotificationProcessor notificationProcessor,
            JsonMapper jsonMapper) {
        this.notificationProcessor = notificationProcessor;
        this.jsonMapper = jsonMapper;
    }

    @KafkaListener(
            topics = "${ledgerflux.kafka.topics.wallet-transactions:wallet.transactions}",
            groupId = "${spring.kafka.consumer.group-id:notification-service}"
    )
    public void onMessage(String payload) {
        TransactionEvent event = jsonMapper.readValue(payload, TransactionEvent.class);
        boolean processed = notificationProcessor.process(event);
        if (!processed) {
            log.debug("Skipped duplicate notification eventId={} transactionId={}",
                    event.eventId(), event.transactionId());
        }
    }
}
