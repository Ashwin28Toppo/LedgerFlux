package com.ledgerflux.notification.service;

import com.ledgerflux.common.event.TransactionEvent;
import com.ledgerflux.common.event.TransactionEventType;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

@Component
public class LoggingNotificationDispatcher implements NotificationDispatcher {

    private static final Logger log = LoggerFactory.getLogger(LoggingNotificationDispatcher.class);

    @Override
    public void dispatch(TransactionEvent event) {
        if (event.eventType() == TransactionEventType.TRANSFER_FAILED) {
            log.warn(
                    "NOTIFICATION_DISPATCHED eventId={} eventType={} transactionId={} sourceUserId={} amount={} currency={} failureReason={} correlationId={}",
                    event.eventId(),
                    event.eventType(),
                    event.transactionId(),
                    event.sourceUserId(),
                    event.amount(),
                    event.currency(),
                    event.failureReason(),
                    event.correlationId()
            );
            return;
        }
        log.info(
                "NOTIFICATION_DISPATCHED eventId={} eventType={} transactionId={} sourceUserId={} targetUserId={} amount={} currency={} correlationId={}",
                event.eventId(),
                event.eventType(),
                event.transactionId(),
                event.sourceUserId(),
                event.targetUserId(),
                event.amount(),
                event.currency(),
                event.correlationId()
        );
    }
}
