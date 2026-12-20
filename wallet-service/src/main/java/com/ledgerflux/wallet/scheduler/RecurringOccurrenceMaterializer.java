package com.ledgerflux.wallet.scheduler;

import com.ledgerflux.wallet.domain.PaymentExecutionAttempt;
import com.ledgerflux.wallet.domain.RecurringPaymentSchedule;
import com.ledgerflux.wallet.repository.PaymentExecutionAttemptRepository;
import com.ledgerflux.wallet.repository.RecurringPaymentScheduleRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Materializes due recurring payment schedules into concrete PaymentExecutionAttempt rows
 * using PostgreSQL FOR UPDATE SKIP LOCKED.
 */
@Component
public class RecurringOccurrenceMaterializer {

    private static final Logger log = LoggerFactory.getLogger(RecurringOccurrenceMaterializer.class);

    private final RecurringPaymentScheduleRepository recurringScheduleRepository;
    private final PaymentExecutionAttemptRepository executionAttemptRepository;
    private final PaymentSchedulerProperties properties;
    private final TransactionTemplate transactionTemplate;

    public RecurringOccurrenceMaterializer(
            RecurringPaymentScheduleRepository recurringScheduleRepository,
            PaymentExecutionAttemptRepository executionAttemptRepository,
            PaymentSchedulerProperties properties,
            TransactionTemplate transactionTemplate) {
        this.recurringScheduleRepository = recurringScheduleRepository;
        this.executionAttemptRepository = executionAttemptRepository;
        this.properties = properties;
        this.transactionTemplate = transactionTemplate;
    }

    public int materializeDueOccurrences() {
        Instant now = Instant.now();
        Integer count = transactionTemplate.execute(status -> {
            List<RecurringPaymentSchedule> dueSchedules =
                    recurringScheduleRepository.claimDueSchedules(now, properties.batchSize());
            int materialized = 0;
            for (RecurringPaymentSchedule schedule : dueSchedules) {
                Instant scheduledFor = schedule.getNextExecutionAt();
                if (scheduledFor == null) {
                    continue;
                }
                if (schedule.getEndAt() != null && scheduledFor.isAfter(schedule.getEndAt())) {
                    schedule.advanceAfterMaterializingOccurrence();
                    recurringScheduleRepository.save(schedule);
                    continue;
                }
                int occurrenceNumber = schedule.advanceAfterMaterializingOccurrence();
                PaymentExecutionAttempt attempt = PaymentExecutionAttempt.forRecurringOccurrence(
                        schedule,
                        occurrenceNumber,
                        scheduledFor,
                        "sched-recur-" + UUID.randomUUID()
                );
                executionAttemptRepository.save(attempt);
                recurringScheduleRepository.save(schedule);
                materialized++;
                log.debug("Materialized recurring occurrence scheduleId={} occurrenceNumber={} scheduledFor={}",
                        schedule.getId(), occurrenceNumber, scheduledFor);
            }
            return materialized;
        });
        return count != null ? count : 0;
    }
}
