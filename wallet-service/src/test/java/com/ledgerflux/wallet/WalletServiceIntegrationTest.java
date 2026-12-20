package com.ledgerflux.wallet;

import com.ledgerflux.wallet.domain.LedgerAccountType;
import com.ledgerflux.wallet.domain.LedgerEntry;
import com.ledgerflux.wallet.domain.LedgerEntryType;
import com.ledgerflux.wallet.domain.OutboxEvent;
import com.ledgerflux.wallet.domain.OutboxStatus;
import com.ledgerflux.wallet.dto.CreateWalletRequest;
import com.ledgerflux.wallet.dto.DepositRequest;
import com.ledgerflux.wallet.dto.TransactionResult;
import com.ledgerflux.wallet.dto.TransferRequest;
import com.ledgerflux.wallet.dto.WalletResponse;
import com.ledgerflux.wallet.dto.WithdrawRequest;
import com.ledgerflux.wallet.exception.IdempotencyConflictException;
import com.ledgerflux.wallet.exception.InsufficientFundsException;
import com.ledgerflux.wallet.exception.InvalidMonetaryAmountException;
import com.ledgerflux.wallet.exception.InvalidTransferException;
import com.ledgerflux.wallet.exception.WalletAccessDeniedException;
import com.ledgerflux.wallet.exception.WalletAlreadyExistsException;
import com.ledgerflux.wallet.outbox.OutboxPublisher;
import com.ledgerflux.wallet.repository.LedgerEntryRepository;
import com.ledgerflux.wallet.repository.LedgerTransactionRepository;
import com.ledgerflux.wallet.repository.OutboxEventRepository;
import com.ledgerflux.wallet.repository.WalletRepository;
import com.ledgerflux.wallet.service.FinancialTransactionService;
import com.ledgerflux.wallet.service.WalletService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.support.SendResult;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;

@SpringBootTest(properties = {
        "ledgerflux.jwt.secret=ledgerflux-test-jwt-secret-key-at-least-32-bytes",
        "ledgerflux.jwt.issuer=https://auth.ledgerflux.local",
        "ledgerflux.outbox.enabled=false"
})
@Testcontainers(disabledWithoutDocker = true)
class WalletServiceIntegrationTest {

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
    private FinancialTransactionService transactionService;

    @Autowired
    private OutboxPublisher outboxPublisher;

    @Autowired
    private WalletRepository walletRepository;

    @Autowired
    private LedgerTransactionRepository transactionRepository;

    @Autowired
    private LedgerEntryRepository entryRepository;

    @Autowired
    private OutboxEventRepository outboxEventRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @MockitoBean
    private KafkaTemplate<String, String> kafkaTemplate;

    @Test
    void createsWalletAndRejectsDuplicateUserCurrency() {
        UUID userId = UUID.randomUUID();
        WalletResponse created = walletService.createWallet(userId, new CreateWalletRequest("inr"));
        assertEquals("INR", created.currency());
        assertEquals(new BigDecimal("0.0000"), created.balance());

        assertThrows(WalletAlreadyExistsException.class,
                () -> walletService.createWallet(userId, new CreateWalletRequest("INR")));
    }

    @Test
    void rejectsUnauthorizedAccessToAnotherUsersWallet() {
        UUID ownerId = UUID.randomUUID();
        UUID otherUserId = UUID.randomUUID();
        WalletResponse wallet = walletService.createWallet(ownerId, new CreateWalletRequest("USD"));

        assertThrows(WalletAccessDeniedException.class,
                () -> walletService.getWallet(otherUserId, wallet.id()));
        assertThrows(WalletAccessDeniedException.class,
                () -> transactionService.deposit(otherUserId, wallet.id(), new DepositRequest(new BigDecimal("10.00"), null), "unauth-dep", "c1"));
        assertThrows(WalletAccessDeniedException.class,
                () -> transactionService.withdraw(otherUserId, wallet.id(), new WithdrawRequest(new BigDecimal("10.00"), null), "unauth-wd", "c2"));
    }

    @Test
    void enforcesCurrencyPrecisionWithoutSilentRounding() {
        UUID userId = UUID.randomUUID();
        WalletResponse inrWallet = walletService.createWallet(userId, new CreateWalletRequest("INR"));
        WalletResponse jpyWallet = walletService.createWallet(userId, new CreateWalletRequest("JPY"));
        WalletResponse bhdWallet = walletService.createWallet(userId, new CreateWalletRequest("BHD"));

        assertThrows(InvalidMonetaryAmountException.class,
                () -> transactionService.deposit(userId, inrWallet.id(), new DepositRequest(new BigDecimal("10.123"), null), "prec-inr", "c1"));
        assertThrows(InvalidMonetaryAmountException.class,
                () -> transactionService.deposit(userId, jpyWallet.id(), new DepositRequest(new BigDecimal("100.5"), null), "prec-jpy", "c2"));
        assertThrows(InvalidMonetaryAmountException.class,
                () -> transactionService.deposit(userId, bhdWallet.id(), new DepositRequest(new BigDecimal("5.1234"), null), "prec-bhd", "c3"));

        TransactionResult bhdOk = transactionService.deposit(
                userId, bhdWallet.id(), new DepositRequest(new BigDecimal("5.125"), "BHD 3 decimals"), "prec-bhd-ok", "c4"
        );
        assertEquals(new BigDecimal("5.1250"), bhdOk.response().amount());
    }

    @Test
    void recordsBalancedDoubleEntryAccountingForDepositAndWithdrawal() {
        UUID userId = UUID.randomUUID();
        WalletResponse wallet = walletService.createWallet(userId, new CreateWalletRequest("USD"));

        TransactionResult deposit = transactionService.deposit(
                userId, wallet.id(), new DepositRequest(new BigDecimal("250.00"), "Initial deposit"), "dep-1", "corr-1"
        );
        assertFalse(deposit.replayed());

        List<LedgerEntry> depositEntries = entryRepository.findAllByTransactionIdOrderByCreatedAtAsc(deposit.response().transactionId());
        assertEquals(2, depositEntries.size());
        assertBalanced(depositEntries);
        assertTrue(depositEntries.stream().anyMatch(e ->
                e.getAccountType() == LedgerAccountType.EXTERNAL_DEPOSIT_CLEARING
                        && e.getEntryType() == LedgerEntryType.DEBIT
                        && e.getWalletId() == null));
        assertTrue(depositEntries.stream().anyMatch(e ->
                e.getAccountType() == LedgerAccountType.USER_WALLET
                        && e.getEntryType() == LedgerEntryType.CREDIT
                        && wallet.id().equals(e.getWalletId())));

        TransactionResult withdrawal = transactionService.withdraw(
                userId, wallet.id(), new WithdrawRequest(new BigDecimal("75.50"), "ATM"), "wd-1", "corr-2"
        );
        List<LedgerEntry> withdrawalEntries = entryRepository.findAllByTransactionIdOrderByCreatedAtAsc(withdrawal.response().transactionId());
        assertEquals(2, withdrawalEntries.size());
        assertBalanced(withdrawalEntries);
        assertTrue(withdrawalEntries.stream().anyMatch(e ->
                e.getAccountType() == LedgerAccountType.USER_WALLET
                        && e.getEntryType() == LedgerEntryType.DEBIT
                        && wallet.id().equals(e.getWalletId())));
        assertTrue(withdrawalEntries.stream().anyMatch(e ->
                e.getAccountType() == LedgerAccountType.EXTERNAL_WITHDRAWAL_CLEARING
                        && e.getEntryType() == LedgerEntryType.CREDIT
                        && e.getWalletId() == null));

        assertEquals(new BigDecimal("174.5000"), walletService.getWallet(userId, wallet.id()).balance());
    }

    @Test
    void rollsBackFailedTransfersAndPreventsOverdrafts() {
        UUID aliceId = UUID.randomUUID();
        UUID bobId = UUID.randomUUID();
        WalletResponse aliceUsd = walletService.createWallet(aliceId, new CreateWalletRequest("USD"));
        WalletResponse bobUsd = walletService.createWallet(bobId, new CreateWalletRequest("USD"));
        WalletResponse bobEur = walletService.createWallet(bobId, new CreateWalletRequest("EUR"));

        transactionService.deposit(aliceId, aliceUsd.id(), new DepositRequest(new BigDecimal("50.00"), null), "dep-rb", "c1");

        long txCountBefore = transactionRepository.count();
        long entryCountBefore = entryRepository.count();
        long outboxCountBefore = outboxEventRepository.count();

        assertThrows(InsufficientFundsException.class, () -> transactionService.transfer(
                aliceId,
                new TransferRequest(aliceUsd.id(), bobUsd.id(), new BigDecimal("75.00"), "Overdraft"),
                "tx-overdraft",
                "c2"
        ));

        assertThrows(InvalidTransferException.class, () -> transactionService.transfer(
                aliceId,
                new TransferRequest(aliceUsd.id(), bobEur.id(), new BigDecimal("10.00"), "Currency mismatch"),
                "tx-mismatch",
                "c3"
        ));

        assertThrows(InvalidTransferException.class, () -> transactionService.transfer(
                aliceId,
                new TransferRequest(aliceUsd.id(), aliceUsd.id(), new BigDecimal("10.00"), "Self"),
                "tx-self",
                "c4"
        ));

        assertEquals(new BigDecimal("50.0000"), walletService.getWallet(aliceId, aliceUsd.id()).balance());
        assertEquals(new BigDecimal("0.0000"), walletService.getWallet(bobId, bobUsd.id()).balance());
        assertEquals(txCountBefore, transactionRepository.count());
        assertEquals(entryCountBefore, entryRepository.count());
        assertEquals(outboxCountBefore, outboxEventRepository.count());
    }

    @Test
    void enforcesIdempotencyReplayAndConflictDetection() {
        UUID userId = UUID.randomUUID();
        WalletResponse wallet = walletService.createWallet(userId, new CreateWalletRequest("INR"));

        TransactionResult first = transactionService.deposit(
                userId, wallet.id(), new DepositRequest(new BigDecimal("100.00"), "First"), "idem-key-1", "c1"
        );
        TransactionResult replay = transactionService.deposit(
                userId, wallet.id(), new DepositRequest(new BigDecimal("100.00"), "First"), "idem-key-1", "c1"
        );

        assertFalse(first.replayed());
        assertTrue(replay.replayed());
        assertEquals(first.response().transactionId(), replay.response().transactionId());
        assertEquals(new BigDecimal("100.0000"), walletService.getWallet(userId, wallet.id()).balance());

        assertThrows(IdempotencyConflictException.class, () -> transactionService.deposit(
                userId, wallet.id(), new DepositRequest(new BigDecimal("200.00"), "First"), "idem-key-1", "c1"
        ));
    }

    @Test
    void executesConcurrentBidirectionalTransfersWithoutDeadlocksOrLostUpdates() throws Exception {
        UUID aliceId = UUID.randomUUID();
        UUID bobId = UUID.randomUUID();
        WalletResponse alice = walletService.createWallet(aliceId, new CreateWalletRequest("USD"));
        WalletResponse bob = walletService.createWallet(bobId, new CreateWalletRequest("USD"));

        transactionService.deposit(aliceId, alice.id(), new DepositRequest(new BigDecimal("1000.00"), "Seed A"), "seed-a", "c1");
        transactionService.deposit(bobId, bob.id(), new DepositRequest(new BigDecimal("1000.00"), "Seed B"), "seed-b", "c2");

        int pairCount = 10;
        ExecutorService pool = Executors.newFixedThreadPool(8);
        CountDownLatch startGate = new CountDownLatch(1);
        List<Future<?>> futures = new ArrayList<>();

        for (int i = 0; i < pairCount; i++) {
            final int idx = i;
            futures.add(pool.submit(() -> {
                startGate.await();
                transactionService.transfer(
                        aliceId,
                        new TransferRequest(alice.id(), bob.id(), new BigDecimal("10.00"), "A->B " + idx),
                        "ab-" + idx,
                        "corr-ab-" + idx
                );
                return null;
            }));
            futures.add(pool.submit(() -> {
                startGate.await();
                transactionService.transfer(
                        bobId,
                        new TransferRequest(bob.id(), alice.id(), new BigDecimal("10.00"), "B->A " + idx),
                        "ba-" + idx,
                        "corr-ba-" + idx
                );
                return null;
            }));
        }

        startGate.countDown();
        for (Future<?> future : futures) {
            future.get();
        }
        pool.shutdown();

        BigDecimal aliceBalance = walletService.getWallet(aliceId, alice.id()).balance();
        BigDecimal bobBalance = walletService.getWallet(bobId, bob.id()).balance();
        assertEquals(new BigDecimal("1000.0000"), aliceBalance);
        assertEquals(new BigDecimal("1000.0000"), bobBalance);
    }

    @Test
    void enforcesLedgerImmutabilityViaPostgresTriggers() {
        UUID userId = UUID.randomUUID();
        WalletResponse wallet = walletService.createWallet(userId, new CreateWalletRequest("USD"));
        TransactionResult tx = transactionService.deposit(
                userId, wallet.id(), new DepositRequest(new BigDecimal("40.00"), "Immutable"), "imm-1", "c1"
        );
        UUID txId = tx.response().transactionId();
        UUID entryId = entryRepository.findAllByTransactionIdOrderByCreatedAtAsc(txId).get(0).getId();

        assertThrows(DataAccessException.class, () ->
                jdbcTemplate.update("UPDATE ledger_entries SET amount = 999.0000 WHERE id = ?", entryId));
        assertThrows(DataAccessException.class, () ->
                jdbcTemplate.update("DELETE FROM ledger_entries WHERE id = ?", entryId));
        assertThrows(DataAccessException.class, () ->
                jdbcTemplate.update("UPDATE ledger_transactions SET amount = 999.0000 WHERE id = ?", txId));
        assertThrows(DataAccessException.class, () ->
                jdbcTemplate.update("DELETE FROM ledger_transactions WHERE id = ?", txId));
    }

    @Test
    void persistsOutboxEventAtomicallyAndRetriesWhenKafkaIsUnavailable() {
        UUID userId = UUID.randomUUID();
        WalletResponse wallet = walletService.createWallet(userId, new CreateWalletRequest("USD"));
        TransactionResult tx = transactionService.deposit(
                userId, wallet.id(), new DepositRequest(new BigDecimal("55.00"), "Outbox"), "outbox-1", "corr-outbox"
        );

        List<OutboxEvent> events = outboxEventRepository.findAllByAggregateIdOrderByCreatedAtAsc(tx.response().transactionId());
        assertEquals(1, events.size());
        assertEquals(OutboxStatus.PENDING, events.get(0).getStatus());

        doThrow(new RuntimeException("Kafka broker unavailable"))
                .when(kafkaTemplate).send(anyString(), anyString(), anyString());

        int publishedDuringOutage = outboxPublisher.publishPendingBatch();
        assertEquals(0, publishedDuringOutage);

        OutboxEvent afterFailure = outboxEventRepository.findById(events.get(0).getId()).orElseThrow();
        assertEquals(OutboxStatus.PENDING, afterFailure.getStatus());
        assertEquals(1, afterFailure.getRetryCount());
        assertNotNull(afterFailure.getLastError());

        // Simulate next attempt due now and Kafka recovery
        jdbcTemplate.update("UPDATE outbox_events SET next_attempt_at = NOW() - INTERVAL '1 second' WHERE id = ?", afterFailure.getId());
        @SuppressWarnings("unchecked")
        SendResult<String, String> sendResult = mock(SendResult.class);
        doReturn(CompletableFuture.completedFuture(sendResult))
                .when(kafkaTemplate).send(anyString(), anyString(), anyString());

        int publishedAfterRecovery = outboxPublisher.publishPendingBatch();
        assertTrue(publishedAfterRecovery >= 1);

        OutboxEvent afterSuccess = outboxEventRepository.findById(events.get(0).getId()).orElseThrow();
        assertEquals(OutboxStatus.PUBLISHED, afterSuccess.getStatus());
        assertNotNull(afterSuccess.getPublishedAt());
    }

    private static void assertBalanced(List<LedgerEntry> entries) {
        BigDecimal debits = entries.stream()
                .filter(e -> e.getEntryType() == LedgerEntryType.DEBIT)
                .map(LedgerEntry::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal credits = entries.stream()
                .filter(e -> e.getEntryType() == LedgerEntryType.CREDIT)
                .map(LedgerEntry::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        assertEquals(0, debits.compareTo(credits));
    }
}
