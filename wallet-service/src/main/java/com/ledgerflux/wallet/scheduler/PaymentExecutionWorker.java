package com.ledgerflux.wallet.scheduler;

import com.ledgerflux.common.event.TransactionEvent;
import com.ledgerflux.common.event.TransactionEventType;
import com.ledgerflux.wallet.domain.ExecutionAttemptStatus;
import com.ledgerflux.wallet.domain.OutboxEvent;
import com.ledgerflux.wallet.domain.PaymentExecutionAttempt;
import com.ledgerflux.wallet.domain.PaymentKind;
import com.ledgerflux.wallet.domain.ScheduledTransferStatus;
import com.ledgerflux.wallet.dto.TransactionResult;
import com.ledgerflux.wallet.dto.TransferRequest;
import com.ledgerflux.wallet.exception.InsufficientFundsException;
import com.ledgerflux.wallet.exception.InvalidCurrencyException;
import com.ledgerflux.wallet.exception.InvalidMonetaryAmountException;
import com.ledgerflux.wallet.exception.InvalidTransferException;
import com.ledgerflux.wallet.exception.WalletAccessDeniedException;
import com.ledgerflux.wallet.exception.WalletInactiveException;
import com.ledgerflux.wallet.exception.WalletNotFoundException;
import com.ledgerflux.wallet.repository.OutboxEventRepository;
import com.ledgerflux.wallet.repository.PaymentExecutionAttemptRepository;
import com.ledgerflux.wallet.repository.RecurringPaymentScheduleRepository;
import com.ledgerflux.wallet.repository.ScheduledTransferRepository;
import com.ledgerflux.wallet.service.FinancialTransactionService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * Claims due PaymentExecutionAttempt rows (plus stale PROCESSING rows for crash recovery)
 * using PostgreSQL FOR UPDATE SKIP LOCKED and executes them via FinancialTransactionService.
 */
@Component
public class PaymentExecutionWorker {

    private static final Logger log = LoggerFactory.getLogger(PaymentExecutionWorker.class);

    private final PaymentExecutionAttemptRepository executionAttemptRepository;
    private final ScheduledTransferRepository scheduledTransferRepository;
    private final RecurringPaymentScheduleRepository recurringScheduleRepository;
    private final OutboxEventRepository outboxEventRepository;
    private final FinancialTransactionService financialTransactionService;
    private final PaymentSchedulerProperties properties;
    private final TransactionTemplate transactionTemplate;
    private final JsonMapper jsonMapper;
    private final String walletTransactionsTopic;

    public PaymentExecutionWorker(
            PaymentExecutionAttemptRepository executionAttemptRepository,
            ScheduledTransferRepository scheduledTransferRepository,
            RecurringPaymentScheduleRepository recurringScheduleRepository,
            OutboxEventRepository outboxEventRepository,
            FinancialTransactionService financialTransactionService,
            PaymentSchedulerProperties properties,
            TransactionTemplate transactionTemplate,
            JsonMapper jsonMapper,
            @Value("${ledgerflux.kafka.topics.wallet-transactions:wallet.transactions}") String walletTransactionsTopic) {
        this.executionAttemptRepository = executionAttemptRepository;
        this.scheduledTransferRepository = scheduledTransferRepository;
        this.recurringScheduleRepository = recurringScheduleRepository;
        this.outboxEventRepository = outboxEventRepository;
        this.financialTransactionService = financialTransactionService;
        this.properties = properties;
        this.transactionTemplate = transactionTemplate;
        this.jsonMapper = jsonMapper;
        this.walletTransactionsTopic = walletTransactionsTopic;
    }

    public int processDueAttempts() {
        List<UUID> claimedIds = claimBatch();
        int processed = 0;
        for (UUID attemptId : claimedIds) {
            executeSingleAttempt(attemptId);
            processed++;
        }
        return processed;
    }

    List<UUID> claimBatch() {
        Instant now = Instant.now();
        Instant staleBefore = now.minusMillis(properties.staleLockTimeoutMs());
        List<UUID> claimed = transactionTemplate.execute(status -> {
            List<PaymentExecutionAttempt> due =
                    executionAttemptRepository.claimDueAttempts(now, properties.batchSize());
            int remaining = properties.batchSize() - due.size();
            List<PaymentExecutionAttempt> stale = remaining > 0
                    ? executionAttemptRepository.claimStaleProcessingAttempts(staleBefore, remaining)
                    : List.of();

            List<PaymentExecutionAttempt> batch = new ArrayList<>(due.size() + stale.size());
            batch.addAll(due);
            batch.addAll(stale);

            List<UUID> ids = new ArrayList<>(batch.size());
            for (PaymentExecutionAttempt attempt : batch) {
                attempt.claimForProcessing(now);
                executionAttemptRepository.save(attempt);
                if (attempt.getPaymentKind() == PaymentKind.SCHEDULED_TRANSFER
                        && attempt.getScheduledTransferId() != null) {
                    scheduledTransferRepository.findByIdForUpdate(attempt.getScheduledTransferId())
                            .ifPresent(st -> {
                                if (st.getStatus() == ScheduledTransferStatus.SCHEDULED) {
                                    st.markProcessing();
                                    scheduledTransferRepository.save(st);
                                }
                            });
                }
                ids.add(attempt.getId());
            }
            return ids;
        });
        return claimed != null ? claimed : List.of();
    }

    void executeSingleAttempt(UUID attemptId) {
        PaymentExecutionAttempt snapshot = executionAttemptRepository.findById(attemptId).orElse(null);
        if (snapshot == null || snapshot.getStatus() != ExecutionAttemptStatus.PROCESSING) {
            return;
        }

        try {
            TransferRequest transferRequest = new TransferRequest(
                    snapshot.getSourceWalletId(),
                    snapshot.getTargetWalletId(),
                    snapshot.getAmount(),
                    snapshot.getDescription()
            );
            String correlationId = snapshot.getCorrelationId() != null
                    ? snapshot.getCorrelationId()
                    : "sched-" + snapshot.getId();

            TransactionResult result = financialTransactionService.transfer(
                    snapshot.getUserId(),
                    transferRequest,
                    snapshot.getExecutionIdempotencyKey(),
                    correlationId
            );
            markSucceeded(attemptId, result.response().transactionId());
        } catch (InsufficientFundsException ex) {
            markFailed(attemptId, "INSUFFICIENT_FUNDS", ex.getMessage());
        } catch (WalletInactiveException ex) {
            markFailed(attemptId, "WALLET_INACTIVE", ex.getMessage());
        } catch (WalletNotFoundException ex) {
            markFailed(attemptId, "WALLET_NOT_FOUND", ex.getMessage());
        } catch (WalletAccessDeniedException ex) {
            markFailed(attemptId, "WALLET_ACCESS_DENIED", ex.getMessage());
        } catch (InvalidTransferException | InvalidCurrencyException | InvalidMonetaryAmountException ex) {
            markFailed(attemptId, "INVALID_TRANSFER", ex.getMessage());
        } catch (RuntimeException ex) {
            log.warn("Transient failure executing payment attempt id={} attemptCount={}",
                    attemptId, snapshot.getAttemptCount(), ex);
            if (snapshot.getAttemptCount() >= properties.maxTransientAttempts()) {
                markFailed(attemptId, "EXECUTION_ERROR",
                        ex.getMessage() != null ? ex.getMessage() : ex.getClass().getSimpleName());
            }
        }
    }

    private void markSucceeded(UUID attemptId, UUID ledgerTransactionId) {
        Instant executedAt = Instant.now();
        transactionTemplate.executeWithoutResult(status -> {
            PaymentExecutionAttempt attempt = executionAttemptRepository.findById(attemptId).orElse(null);
            if (attempt == null || attempt.getStatus() != ExecutionAttemptStatus.PROCESSING) {
                return;
            }
            attempt.markCompleted(ledgerTransactionId, executedAt);
            executionAttemptRepository.save(attempt);

            if (attempt.getPaymentKind() == PaymentKind.SCHEDULED_TRANSFER
                    && attempt.getScheduledTransferId() != null) {
                scheduledTransferRepository.findByIdForUpdate(attempt.getScheduledTransferId())
                        .ifPresent(st -> {
                            st.markCompleted(ledgerTransactionId, executedAt);
                            scheduledTransferRepository.save(st);
                        });
            } else if (attempt.getPaymentKind() == PaymentKind.RECURRING_PAYMENT
                    && attempt.getRecurringScheduleId() != null) {
                recurringScheduleRepository.findByIdForUpdate(attempt.getRecurringScheduleId())
                        .ifPresent(schedule -> {
                            schedule.recordExecutionAt(executedAt);
                            recurringScheduleRepository.save(schedule);
                        });
            }
        });
    }

    private void markFailed(UUID attemptId, String failureCode, String failureReason) {
        Instant executedAt = Instant.now();
        transactionTemplate.executeWithoutResult(status -> {
            PaymentExecutionAttempt attempt = executionAttemptRepository.findById(attemptId).orElse(null);
            if (attempt == null || attempt.getStatus() != ExecutionAttemptStatus.PROCESSING) {
                return;
            }
            attempt.markFailed(failureCode, failureReason, executedAt);
            executionAttemptRepository.save(attempt);

            if (attempt.getPaymentKind() == PaymentKind.SCHEDULED_TRANSFER
                    && attempt.getScheduledTransferId() != null) {
                scheduledTransferRepository.findByIdForUpdate(attempt.getScheduledTransferId())
                        .ifPresent(st -> {
                            st.markFailed(failureCode, failureReason, executedAt);
                            scheduledTransferRepository.save(st);
                        });
            } else if (attempt.getPaymentKind() == PaymentKind.RECURRING_PAYMENT
                    && attempt.getRecurringScheduleId() != null) {
                recurringScheduleRepository.findByIdForUpdate(attempt.getRecurringScheduleId())
                        .ifPresent(schedule -> {
                            schedule.recordExecutionAt(executedAt);
                            recurringScheduleRepository.save(schedule);
                        });
            }

            persistFailureOutboxEvent(attempt, executedAt, failureReason);
        });
    }

    private void persistFailureOutboxEvent(
            PaymentExecutionAttempt attempt,
            Instant occurredAt,
            String failureReason) {
        UUID eventId = UUID.randomUUID();
        TransactionEvent event = new TransactionEvent(
                eventId,
                TransactionEventType.TRANSFER_FAILED,
                occurredAt,
                attempt.getId(),
                "TRANSFER",
                attempt.getSourceWalletId(),
                attempt.getTargetWalletId(),
                attempt.getUserId(),
                null,
                attempt.getAmount(),
                attempt.getCurrency(),
                attempt.getDescription(),
                attempt.getExecutionIdempotencyKey(),
                attempt.getCorrelationId(),
                failureReason
        );
        String payload;
        try {
            payload = jsonMapper.writeValueAsString(event);
        } catch (JacksonException ex) {
            throw new IllegalStateException("Failed to serialize TRANSFER_FAILED event", ex);
        }

        OutboxEvent outbox = new OutboxEvent(
                eventId,
                "SCHEDULED_PAYMENT_ATTEMPT",
                attempt.getId(),
                TransactionEventType.TRANSFER_FAILED.name(),
                walletTransactionsTopic,
                attempt.getSourceWalletId().toString(),
                payload
        );
        outboxEventRepository.save(outbox);
    }
}
