package com.ledgerflux.wallet;

import com.ledgerflux.common.event.TransactionEvent;
import com.ledgerflux.common.event.TransactionEventType;
import com.ledgerflux.wallet.domain.ExecutionAttemptStatus;
import com.ledgerflux.wallet.domain.OutboxEvent;
import com.ledgerflux.wallet.domain.RecurringFrequency;
import com.ledgerflux.wallet.domain.RecurringScheduleStatus;
import com.ledgerflux.wallet.domain.ScheduledTransferStatus;
import com.ledgerflux.wallet.dto.CreateRecurringScheduleRequest;
import com.ledgerflux.wallet.dto.CreateScheduledTransferRequest;
import com.ledgerflux.wallet.dto.CreateWalletRequest;
import com.ledgerflux.wallet.dto.DepositRequest;
import com.ledgerflux.wallet.dto.PagedResponse;
import com.ledgerflux.wallet.dto.PaymentExecutionResponse;
import com.ledgerflux.wallet.dto.RecurringScheduleResponse;
import com.ledgerflux.wallet.dto.ScheduledTransferResponse;
import com.ledgerflux.wallet.dto.TransferRequest;
import com.ledgerflux.wallet.dto.WalletResponse;
import com.ledgerflux.wallet.exception.InvalidMonetaryAmountException;
import com.ledgerflux.wallet.exception.InvalidPaymentStateException;
import com.ledgerflux.wallet.exception.InvalidScheduleTimeException;
import com.ledgerflux.wallet.exception.InvalidTransferException;
import com.ledgerflux.wallet.exception.WalletAccessDeniedException;
import com.ledgerflux.wallet.repository.LedgerTransactionRepository;
import com.ledgerflux.wallet.repository.OutboxEventRepository;
import com.ledgerflux.wallet.repository.PaymentExecutionAttemptRepository;
import com.ledgerflux.wallet.repository.WalletRepository;
import com.ledgerflux.wallet.scheduler.PaymentExecutionWorker;
import com.ledgerflux.wallet.scheduler.RecurringOccurrenceMaterializer;
import com.ledgerflux.wallet.service.FinancialTransactionService;
import com.ledgerflux.wallet.service.PaymentScheduleService;
import com.ledgerflux.wallet.service.WalletService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.PageRequest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(properties = {
        "ledgerflux.jwt.secret=ledgerflux-test-jwt-secret-key-at-least-32-bytes",
        "ledgerflux.jwt.issuer=https://auth.ledgerflux.local",
        "ledgerflux.outbox.enabled=false",
        "ledgerflux.scheduler.enabled=false",
        "ledgerflux.scheduler.stale-lock-timeout-ms=30000"
})
@Testcontainers(disabledWithoutDocker = true)
class ScheduledPaymentIntegrationTest {

    @Container
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:16-alpine")
            .withDatabaseName("wallet_db")
            .withUsername("ledgerflux")
            .withPassword("ledgerflux_test");

    @DynamicPropertySource
    static void configureDatasource(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @Autowired
    private WalletService walletService;

    @Autowired
    private FinancialTransactionService financialTransactionService;

    @Autowired
    private PaymentScheduleService scheduleService;

    @Autowired
    private RecurringOccurrenceMaterializer materializer;

    @Autowired
    private PaymentExecutionWorker executionWorker;

    @Autowired
    private WalletRepository walletRepository;

    @Autowired
    private LedgerTransactionRepository ledgerTransactionRepository;

    @Autowired
    private PaymentExecutionAttemptRepository attemptRepository;

    @Autowired
    private OutboxEventRepository outboxEventRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private JsonMapper jsonMapper;

    @MockitoBean
    private KafkaTemplate<String, String> kafkaTemplate;

    @Test
    void validatesCreationRulesAndDoesNotChangeBalancesAtScheduleTime() {
        UUID owner = UUID.randomUUID();
        UUID otherUser = UUID.randomUUID();

        WalletResponse srcUsd = walletService.createWallet(owner, new CreateWalletRequest("USD"));
        WalletResponse dstUsd = walletService.createWallet(otherUser, new CreateWalletRequest("USD"));
        WalletResponse dstEur = walletService.createWallet(otherUser, new CreateWalletRequest("EUR"));

        financialTransactionService.deposit(owner, srcUsd.id(), new DepositRequest(new BigDecimal("100.00"), "Seed"), "dep-1", "c1");

        // Past date rejected
        assertThrows(InvalidScheduleTimeException.class, () ->
                scheduleService.createScheduledTransfer(owner, new CreateScheduledTransferRequest(
                        srcUsd.id(), dstUsd.id(), new BigDecimal("10.00"),
                        Instant.now().minusSeconds(60), "Past"
                ), "sched-past", "c2"));

        // Invalid precision rejected
        assertThrows(InvalidMonetaryAmountException.class, () ->
                scheduleService.createScheduledTransfer(owner, new CreateScheduledTransferRequest(
                        srcUsd.id(), dstUsd.id(), new BigDecimal("10.123"),
                        Instant.now().plusSeconds(600), "Bad scale"
                ), "sched-scale", "c3"));

        // Currency mismatch rejected
        assertThrows(InvalidTransferException.class, () ->
                scheduleService.createScheduledTransfer(owner, new CreateScheduledTransferRequest(
                        srcUsd.id(), dstEur.id(), new BigDecimal("10.00"),
                        Instant.now().plusSeconds(600), "Mismatch"
                ), "sched-curr", "c4"));

        // Unauthorized source wallet rejected
        assertThrows(WalletAccessDeniedException.class, () ->
                scheduleService.createScheduledTransfer(otherUser, new CreateScheduledTransferRequest(
                        srcUsd.id(), dstUsd.id(), new BigDecimal("10.00"),
                        Instant.now().plusSeconds(600), "Steal"
                ), "sched-unauth", "c5"));

        // Valid scheduled transfer does NOT change balances
        ScheduledTransferResponse created = scheduleService.createScheduledTransfer(owner, new CreateScheduledTransferRequest(
                srcUsd.id(), dstUsd.id(), new BigDecimal("40.00"),
                Instant.now().plusSeconds(600), "Rent"
        ), "sched-ok", "c6");

        assertEquals(ScheduledTransferStatus.SCHEDULED, created.status());
        assertEquals(0, new BigDecimal("100.0000").compareTo(walletRepository.findById(srcUsd.id()).orElseThrow().getBalance()));
        assertEquals(0, new BigDecimal("0.0000").compareTo(walletRepository.findById(dstUsd.id()).orElseThrow().getBalance()));
    }

    @Test
    void executesDueScheduledTransferAndHandlesCancellation() throws Exception {
        UUID alice = UUID.randomUUID();
        UUID bob = UUID.randomUUID();
        WalletResponse src = walletService.createWallet(alice, new CreateWalletRequest("USD"));
        WalletResponse dst = walletService.createWallet(bob, new CreateWalletRequest("USD"));
        financialTransactionService.deposit(alice, src.id(), new DepositRequest(new BigDecimal("150.00"), "Init"), "dep-exec-1", "c1");

        // 1. Cancelled scheduled transfer must never execute
        ScheduledTransferResponse toCancel = scheduleService.createScheduledTransfer(alice, new CreateScheduledTransferRequest(
                src.id(), dst.id(), new BigDecimal("50.00"),
                Instant.now().plusMillis(200), "Cancel me"
        ), "sched-cancel-1", "c2");
        ScheduledTransferResponse cancelled = scheduleService.cancelScheduledTransfer(alice, toCancel.id());
        assertEquals(ScheduledTransferStatus.CANCELLED, cancelled.status());

        // 2. Due scheduled transfer executes atomically
        ScheduledTransferResponse due = scheduleService.createScheduledTransfer(alice, new CreateScheduledTransferRequest(
                src.id(), dst.id(), new BigDecimal("25.50"),
                Instant.now().plusMillis(200), "Pay Bob"
        ), "sched-due-1", "c3");

        Thread.sleep(300);
        int processed = executionWorker.processDueAttempts();
        assertEquals(1, processed);

        ScheduledTransferResponse updated = scheduleService.getScheduledTransfer(alice, due.id());
        assertEquals(ScheduledTransferStatus.COMPLETED, updated.status());
        assertNotNull(updated.ledgerTransactionId());
        assertNotNull(updated.executedAt());

        assertEquals(0, new BigDecimal("124.5000").compareTo(walletRepository.findById(src.id()).orElseThrow().getBalance()));
        assertEquals(0, new BigDecimal("25.5000").compareTo(walletRepository.findById(dst.id()).orElseThrow().getBalance()));

        // Cancelling a completed transfer returns 409 conflict (InvalidPaymentStateException)
        assertThrows(InvalidPaymentStateException.class, () -> scheduleService.cancelScheduledTransfer(alice, due.id()));
    }

    @Test
    void insufficientBalanceAtExecutionTimeFailsCleanlyAndEmitsTransferFailedOutbox() throws Exception {
        UUID alice = UUID.randomUUID();
        UUID bob = UUID.randomUUID();
        WalletResponse src = walletService.createWallet(alice, new CreateWalletRequest("USD"));
        WalletResponse dst = walletService.createWallet(bob, new CreateWalletRequest("USD"));
        financialTransactionService.deposit(alice, src.id(), new DepositRequest(new BigDecimal("10.00"), "Small"), "dep-fail-1", "c1");

        ScheduledTransferResponse due = scheduleService.createScheduledTransfer(alice, new CreateScheduledTransferRequest(
                src.id(), dst.id(), new BigDecimal("75.00"),
                Instant.now().plusMillis(200), "Too much"
        ), "sched-fail-1", "c2");

        Thread.sleep(300);
        executionWorker.processDueAttempts();

        ScheduledTransferResponse failed = scheduleService.getScheduledTransfer(alice, due.id());
        assertEquals(ScheduledTransferStatus.FAILED, failed.status());
        assertEquals("INSUFFICIENT_FUNDS", failed.failureCode());
        assertNull(failed.ledgerTransactionId());

        // Balances remain unchanged
        assertEquals(0, new BigDecimal("10.0000").compareTo(walletRepository.findById(src.id()).orElseThrow().getBalance()));
        assertEquals(0, new BigDecimal("0.0000").compareTo(walletRepository.findById(dst.id()).orElseThrow().getBalance()));

        // TRANSFER_FAILED outbox event persisted
        List<OutboxEvent> outboxEvents = outboxEventRepository.findAll();
        boolean hasFailedEvent = outboxEvents.stream().anyMatch(e -> {
            if (!TransactionEventType.TRANSFER_FAILED.name().equals(e.getEventType())) {
                return false;
            }
            TransactionEvent parsed = jsonMapper.readValue(e.getPayload(), TransactionEvent.class);
            return parsed.eventType() == TransactionEventType.TRANSFER_FAILED
                    && parsed.failureReason() != null;
        });
        assertTrue(hasFailedEvent);
    }

    @Test
    void concurrentWorkersAndStaleLockRecoveryPreventDuplicateExecution() throws Exception {
        UUID alice = UUID.randomUUID();
        UUID bob = UUID.randomUUID();
        WalletResponse src = walletService.createWallet(alice, new CreateWalletRequest("USD"));
        WalletResponse dst = walletService.createWallet(bob, new CreateWalletRequest("USD"));
        financialTransactionService.deposit(alice, src.id(), new DepositRequest(new BigDecimal("200.00"), "Seed"), "dep-conc-1", "c1");

        ScheduledTransferResponse due = scheduleService.createScheduledTransfer(alice, new CreateScheduledTransferRequest(
                src.id(), dst.id(), new BigDecimal("30.00"),
                Instant.now().plusMillis(200), "Concurrent test"
        ), "sched-conc-1", "c2");

        Thread.sleep(300);

        // Two concurrent workers race to claim & execute the same due attempt
        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch startGate = new CountDownLatch(1);
        Future<Integer> f1 = pool.submit(() -> {
            startGate.await();
            return executionWorker.processDueAttempts();
        });
        Future<Integer> f2 = pool.submit(() -> {
            startGate.await();
            return executionWorker.processDueAttempts();
        });
        startGate.countDown();
        int totalProcessed = f1.get() + f2.get();
        pool.shutdown();

        assertEquals(1, totalProcessed);
        assertEquals(0, new BigDecimal("170.0000").compareTo(walletRepository.findById(src.id()).orElseThrow().getBalance()));

        // Now simulate a crash recovery scenario:
        // Create another scheduled transfer, execute financial transfer directly with its idempotency key,
        // and leave the attempt in stale PROCESSING state.
        ScheduledTransferResponse crashed = scheduleService.createScheduledTransfer(alice, new CreateScheduledTransferRequest(
                src.id(), dst.id(), new BigDecimal("20.00"),
                Instant.now().plusMillis(200), "Crash recovery"
        ), "sched-crash-1", "c3");

        String execKey = "sched:" + crashed.id() + ":occ:1";
        financialTransactionService.transfer(
                alice,
                new TransferRequest(src.id(), dst.id(), new BigDecimal("20.00"), "Crash recovery"),
                execKey,
                "c3"
        );
        Instant staleTime = Instant.now().minusSeconds(120);
        jdbcTemplate.update(
                "UPDATE payment_execution_attempts SET status = 'PROCESSING', attempt_count = 1, processing_started_at = ? WHERE scheduled_transfer_id = ?",
                Timestamp.from(staleTime), crashed.id()
        );

        int recovered = executionWorker.processDueAttempts();
        assertEquals(1, recovered);
        assertEquals(ScheduledTransferStatus.COMPLETED, scheduleService.getScheduledTransfer(alice, crashed.id()).status());
        // Balance must be 170 - 20 = 150 (NOT 130!)
        assertEquals(0, new BigDecimal("150.0000").compareTo(walletRepository.findById(src.id()).orElseThrow().getBalance()));
        assertTrue(ledgerTransactionRepository.findByInitiatedByUserIdAndIdempotencyKey(alice, execKey).isPresent());
    }

    @Test
    void recurringScheduleMaterializesOccurrencesRespectsEndDateAndTracksHistory() throws Exception {
        UUID alice = UUID.randomUUID();
        UUID bob = UUID.randomUUID();
        WalletResponse src = walletService.createWallet(alice, new CreateWalletRequest("USD"));
        WalletResponse dst = walletService.createWallet(bob, new CreateWalletRequest("USD"));
        financialTransactionService.deposit(alice, src.id(), new DepositRequest(new BigDecimal("100.00"), "Seed"), "dep-rec-1", "c1");

        Instant start = Instant.now().plusMillis(200);
        RecurringScheduleResponse schedule = scheduleService.createRecurringSchedule(alice, new CreateRecurringScheduleRequest(
                src.id(), dst.id(), new BigDecimal("15.00"), "USD",
                RecurringFrequency.DAILY, start, start.plusSeconds(3600), "Daily allowance"
        ), "recur-1");

        assertEquals(RecurringScheduleStatus.ACTIVE, schedule.status());
        Thread.sleep(300);

        int materialized = materializer.materializeDueOccurrences();
        assertEquals(1, materialized);
        int executed = executionWorker.processDueAttempts();
        assertEquals(1, executed);

        // Next execution is 1 day later, which exceeds endAt (+3600s), so schedule should be COMPLETED
        RecurringScheduleResponse after = scheduleService.getRecurringSchedule(alice, schedule.id());
        assertEquals(RecurringScheduleStatus.COMPLETED, after.status());
        assertEquals(1, after.occurrenceCount());
        assertNull(after.nextExecutionAt());

        PagedResponse<PaymentExecutionResponse> history = scheduleService.listExecutionHistory(
                alice, null, schedule.id(), ExecutionAttemptStatus.COMPLETED, PageRequest.of(0, 10));
        assertEquals(1, history.totalElements());
        assertEquals(1, history.content().getFirst().occurrenceNumber());
        assertNotNull(history.content().getFirst().ledgerTransactionId());
    }
}
