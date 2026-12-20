package com.ledgerflux.notification.service;

import com.ledgerflux.common.event.TransactionEvent;

public interface NotificationDispatcher {

    void dispatch(TransactionEvent event);
}
