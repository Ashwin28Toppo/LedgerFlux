package com.ledgerflux.transaction;

import com.ledgerflux.common.event.TransactionEvent;
import com.ledgerflux.common.event.TransactionEventType;
import com.ledgerflux.transaction.dto.PagedTransactionResponse;
import com.ledgerflux.transaction.dto.TransactionFilter;
import com.ledgerflux.transaction.dto.TransactionHistoryResponse;
import com.ledgerflux.transaction.exception.TransactionAccessDeniedException;
import com.ledgerflux.transaction.repository.TransactionHistoryRepository;
import com.ledgerflux.transaction.service.TransactionHistoryService;
import org.apache.kafka.clients.consumer.ConsumerConfig;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.common.serialization.StringDeserializer;
import org.awaitility.Awaitility;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.PageRequest;
import org.springframework.kafka.core.DefaultKafkaConsumerFactory;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.test.utils.KafkaTestUtils;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.kafka.KafkaContainer;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(properties = {
        "ledgerflux.jwt.secret=ledgerflux-test-jwt-secret-key-at-least-32-bytes",
        "ledgerflux.jwt.issuer=https://auth.ledgerflux.local",
        "ledgerflux.kafka.retry.interval-ms=50",
        "ledgerflux.kafka.retry.max-attempts=2"
})
@Testcontainers(disabledWithoutDocker = true)
class TransactionServiceIntegrationTest {

    @Container
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:16-alpine")
            .withDatabaseName("transaction_db")
            .withUsername("ledgerflux")
            .withPassword("ledgerflux_test");

    @Container
    static final KafkaContainer KAFKA = new KafkaContainer(
            DockerImageName.parse("apache/kafka:3.8.1")
    );

    @DynamicPropertySource
    static void configureProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
        registry.add("spring.kafka.bootstrap-servers", KAFKA::getBootstrapServers);
    }

    @Autowired
    private KafkaTemplate<String, String> kafkaTemplate;

    @Autowired
    private TransactionHistoryRepository repository;

    @Autowired
    private TransactionHistoryService service;

    @Autowired
    private JsonMapper jsonMapper;

    @Test
    void consumesAllEventTypesDeduplicatesAndEnforcesAuthorizationAndFiltering() throws Exception {
        UUID alice = UUID.randomUUID();
        UUID bob = UUID.randomUUID();
        UUID charlie = UUID.randomUUID();
        UUID aliceInrWallet = UUID.randomUUID();
        UUID bobInrWallet = UUID.randomUUID();

        Instant t1 = Instant.now().minusSeconds(300);
        Instant t2 = Instant.now().minusSeconds(200);
        Instant t3 = Instant.now().minusSeconds(100);

        TransactionEvent deposit = new TransactionEvent(
                UUID.randomUUID(),
                TransactionEventType.DEPOSIT_COMPLETED,
                t1,
                UUID.randomUUID(),
                "DEPOSIT",
                null,
                aliceInrWallet,
                null,
                alice,
                new BigDecimal("500.0000"),
                "INR",
                "Alice deposit",
                "idem-dep",
                "corr-dep"
        );
        TransactionEvent withdrawal = new TransactionEvent(
                UUID.randomUUID(),
                TransactionEventType.WITHDRAWAL_COMPLETED,
                t2,
                UUID.randomUUID(),
                "WITHDRAWAL",
                aliceInrWallet,
                null,
                alice,
                null,
                new BigDecimal("100.0000"),
                "INR",
                "Alice withdrawal",
                "idem-wd",
                "corr-wd"
        );
        TransactionEvent transfer = new TransactionEvent(
                UUID.randomUUID(),
                TransactionEventType.TRANSFER_COMPLETED,
                t3,
                UUID.randomUUID(),
                "TRANSFER",
                aliceInrWallet,
                bobInrWallet,
                alice,
                bob,
                new BigDecimal("200.0000"),
                "INR",
                "Alice to Bob",
                "idem-tr",
                "corr-tr"
        );

        // Publish deposit twice (duplicate Kafka delivery) + withdrawal + transfer
        kafkaTemplate.send("wallet.transactions", aliceInrWallet.toString(), jsonMapper.writeValueAsString(deposit)).get();
        kafkaTemplate.send("wallet.transactions", aliceInrWallet.toString(), jsonMapper.writeValueAsString(deposit)).get();
        kafkaTemplate.send("wallet.transactions", aliceInrWallet.toString(), jsonMapper.writeValueAsString(withdrawal)).get();
        kafkaTemplate.send("wallet.transactions", aliceInrWallet.toString(), jsonMapper.writeValueAsString(transfer)).get();

        Awaitility.await().atMost(Duration.ofSeconds(15)).untilAsserted(() -> {
            assertTrue(repository.existsByEventId(deposit.eventId()));
            assertTrue(repository.existsByEventId(withdrawal.eventId()));
            assertTrue(repository.existsByEventId(transfer.eventId()));
        });

        // Verify duplicate eventId did not create a duplicate row
        assertEquals(1, repository.findAll().stream()
                .filter(e -> e.getEventId().equals(deposit.eventId()))
                .count());

        // Verify lookup by transaction_id & ownership authorization
        TransactionHistoryResponse bobView = service.getTransaction(bob, transfer.transactionId());
        assertEquals(transfer.transactionId(), bobView.transactionId());
        assertThrows(TransactionAccessDeniedException.class,
                () -> service.getTransaction(charlie, transfer.transactionId()));

        // Verify pagination, filtering, and stable sorting
        PagedTransactionResponse aliceAll = service.listTransactions(
                alice, new TransactionFilter(null, "INR", aliceInrWallet, null, null), PageRequest.of(0, 2)
        );
        assertEquals(3, aliceAll.totalElements());
        assertEquals(2, aliceAll.content().size());
        assertEquals(2, aliceAll.totalPages());

        PagedTransactionResponse aliceTransfers = service.listTransactions(
                alice, new TransactionFilter("TRANSFER", "INR", null, t2, t3.plusSeconds(10)), PageRequest.of(0, 10)
        );
        assertEquals(1, aliceTransfers.totalElements());
        assertEquals(transfer.transactionId(), aliceTransfers.content().get(0).transactionId());

        PagedTransactionResponse charlieAll = service.listTransactions(
                charlie, new TransactionFilter(null, null, aliceInrWallet, null, null), PageRequest.of(0, 10)
        );
        assertEquals(0, charlieAll.totalElements());
    }

    @Test
    void handlesConcurrentDuplicateRecordEventSafely() throws Exception {
        UUID user = UUID.randomUUID();
        TransactionEvent event = new TransactionEvent(
                UUID.randomUUID(),
                TransactionEventType.DEPOSIT_COMPLETED,
                Instant.now(),
                UUID.randomUUID(),
                "DEPOSIT",
                null,
                UUID.randomUUID(),
                null,
                user,
                new BigDecimal("42.0000"),
                "USD",
                "Concurrent dup",
                "idem-conc",
                "corr-conc"
        );

        ExecutorService pool = Executors.newFixedThreadPool(4);
        CountDownLatch gate = new CountDownLatch(1);
        List<Future<Boolean>> futures = new ArrayList<>();
        for (int i = 0; i < 4; i++) {
            futures.add(pool.submit(() -> {
                gate.await();
                return service.recordEvent(event);
            }));
        }
        gate.countDown();

        int insertedCount = 0;
        for (Future<Boolean> f : futures) {
            if (Boolean.TRUE.equals(f.get())) {
                insertedCount++;
            }
        }
        pool.shutdown();

        assertEquals(1, insertedCount);
    }

    @Test
    void routesMalformedJsonDirectlyToDlt() throws Exception {
        kafkaTemplate.send("wallet.transactions", "bad-key", "{not-valid-json").get();

        Map<String, Object> consumerProps = KafkaTestUtils.consumerProps(
                KAFKA.getBootstrapServers(), "tx-dlt-verifier", true
        );
        consumerProps.put(ConsumerConfig.AUTO_OFFSET_RESET_CONFIG, "earliest");
        consumerProps.put(ConsumerConfig.KEY_DESERIALIZER_CLASS_CONFIG, StringDeserializer.class);
        consumerProps.put(ConsumerConfig.VALUE_DESERIALIZER_CLASS_CONFIG, StringDeserializer.class);

        try (var consumer = new DefaultKafkaConsumerFactory<String, String>(consumerProps).createConsumer()) {
            consumer.subscribe(List.of("wallet.transactions.dlt"));
            ConsumerRecord<String, String> dltRecord = KafkaTestUtils.getSingleRecord(
                    consumer, "wallet.transactions.dlt", Duration.ofSeconds(15)
            );
            assertNotNull(dltRecord);
            assertEquals("{not-valid-json", dltRecord.value());
        }
    }

    @Test
    void ignoresTransferFailedEventsWithoutBreakingHistory() {
        TransactionEvent failed = new TransactionEvent(
                UUID.randomUUID(),
                TransactionEventType.TRANSFER_FAILED,
                Instant.now(),
                UUID.randomUUID(),
                "TRANSFER",
                UUID.randomUUID(),
                UUID.randomUUID(),
                UUID.randomUUID(),
                null,
                new BigDecimal("50.0000"),
                "USD",
                "Scheduled rent",
                "sched:1:occ:1",
                "corr-failed-1",
                "Insufficient funds"
        );
        org.junit.jupiter.api.Assertions.assertFalse(service.recordEvent(failed));
        org.junit.jupiter.api.Assertions.assertFalse(repository.existsByEventId(failed.eventId()));
    }
}
