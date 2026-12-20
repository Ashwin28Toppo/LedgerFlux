package com.ledgerflux.transaction.consumer;

import com.ledgerflux.common.event.TransactionEvent;
import com.ledgerflux.transaction.service.TransactionHistoryService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

@Component
public class TransactionEventConsumer {

    private static final Logger log = LoggerFactory.getLogger(TransactionEventConsumer.class);

    private final TransactionHistoryService transactionHistoryService;
    private final JsonMapper jsonMapper;

    public TransactionEventConsumer(
            TransactionHistoryService transactionHistoryService,
            JsonMapper jsonMapper) {
        this.transactionHistoryService = transactionHistoryService;
        this.jsonMapper = jsonMapper;
    }

    @KafkaListener(
            topics = "${ledgerflux.kafka.topics.wallet-transactions:wallet.transactions}",
            groupId = "${spring.kafka.consumer.group-id:transaction-service}"
    )
    public void onMessage(String payload) {
        TransactionEvent event = jsonMapper.readValue(payload, TransactionEvent.class);
        boolean recorded = transactionHistoryService.recordEvent(event);
        if (recorded) {
            log.info("Recorded transaction history eventId={} transactionId={} type={} correlationId={}",
                    event.eventId(), event.transactionId(), event.eventType(), event.correlationId());
        } else {
            log.debug("Skipped duplicate transaction history eventId={} transactionId={}",
                    event.eventId(), event.transactionId());
        }
    }
}
