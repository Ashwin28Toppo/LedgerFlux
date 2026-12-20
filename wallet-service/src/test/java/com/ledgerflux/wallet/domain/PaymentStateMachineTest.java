package com.ledgerflux.wallet.domain;

import com.ledgerflux.wallet.exception.InvalidPaymentStateException;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

class PaymentStateMachineTest {

    @Test
    void scheduledTransferRejectsInvalidTransitions() {
        ScheduledTransfer st = new ScheduledTransfer(
                UUID.randomUUID(),
                UUID.randomUUID(),
                UUID.randomUUID(),
                UUID.randomUUID(),
                new BigDecimal("10.0000"),
                "USD",
                "Rent",
                Instant.now().plusSeconds(3600),
                "key-1",
                "hash-1"
        );
        st.cancel(Instant.now());
        assertEquals(ScheduledTransferStatus.CANCELLED, st.getStatus());

        assertThrows(InvalidPaymentStateException.class, st::markProcessing);
        assertThrows(InvalidPaymentStateException.class,
                () -> st.markCompleted(UUID.randomUUID(), Instant.now()));
        assertThrows(InvalidPaymentStateException.class, () -> st.cancel(Instant.now()));
    }

    @Test
    void executionAttemptPreventsFailedFromBecomingCompleted() {
        ScheduledTransfer st = new ScheduledTransfer(
                UUID.randomUUID(),
                UUID.randomUUID(),
                UUID.randomUUID(),
                UUID.randomUUID(),
                new BigDecimal("25.0000"),
                "USD",
                null,
                Instant.now().plusSeconds(60),
                "key-2",
                "hash-2"
        );
        PaymentExecutionAttempt attempt = PaymentExecutionAttempt.forScheduledTransfer(st, "corr-1");
        attempt.claimForProcessing(Instant.now());
        attempt.markFailed("INSUFFICIENT_FUNDS", "Insufficient balance", Instant.now());

        assertEquals(ExecutionAttemptStatus.FAILED, attempt.getStatus());
        assertThrows(InvalidPaymentStateException.class,
                () -> attempt.markCompleted(UUID.randomUUID(), Instant.now()));
        assertThrows(InvalidPaymentStateException.class, attempt::cancel);
    }

    @Test
    void recurringScheduleCompletesWhenNextOccurrenceExceedsEndAt() {
        Instant start = Instant.parse("2027-01-01T00:00:00Z");
        Instant end = Instant.parse("2027-01-02T00:00:00Z");
        RecurringPaymentSchedule schedule = new RecurringPaymentSchedule(
                UUID.randomUUID(),
                UUID.randomUUID(),
                UUID.randomUUID(),
                UUID.randomUUID(),
                new BigDecimal("5.0000"),
                "USD",
                RecurringFrequency.DAILY,
                null,
                start,
                end,
                "key-3",
                "hash-3"
        );

        assertEquals(1, schedule.advanceAfterMaterializingOccurrence());
        assertEquals(RecurringScheduleStatus.ACTIVE, schedule.getStatus());
        assertEquals(end, schedule.getNextExecutionAt());

        assertEquals(2, schedule.advanceAfterMaterializingOccurrence());
        assertEquals(RecurringScheduleStatus.COMPLETED, schedule.getStatus());
        assertNull(schedule.getNextExecutionAt());
    }
}
