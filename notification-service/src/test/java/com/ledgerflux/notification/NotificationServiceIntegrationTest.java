package com.ledgerflux.notification;

import com.ledgerflux.common.event.TransactionEvent;
import com.ledgerflux.common.event.TransactionEventType;
import com.ledgerflux.notification.repository.ProcessedEventRepository;
import com.ledgerflux.notification.service.NotificationDispatcher;
import com.ledgerflux.notification.service.NotificationProcessor;
import org.apache.kafka.clients.consumer.ConsumerConfig;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.common.serialization.StringDeserializer;
import org.awaitility.Awaitility;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.kafka.core.DefaultKafkaConsumerFactory;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.test.utils.KafkaTestUtils;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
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
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

@SpringBootTest(properties = {
        "ledgerflux.kafka.retry.interval-ms=50",
        "ledgerflux.kafka.retry.max-attempts=3"
})
@Testcontainers(disabledWithoutDocker = true)
class NotificationServiceIntegrationTest {

    @Container
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:16-alpine")
            .withDatabaseName("notification_db")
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
    private ProcessedEventRepository processedEventRepository;

    @Autowired
    private NotificationProcessor notificationProcessor;

    @Autowired
    private JsonMapper jsonMapper;

    @MockitoSpyBean
    private NotificationDispatcher notificationDispatcher;

    @Test
    void consumesAndDeduplicatesDuplicateKafkaDeliveries() throws Exception {
        UUID eventId = UUID.randomUUID();
        TransactionEvent event = new TransactionEvent(
                eventId,
                TransactionEventType.TRANSFER_COMPLETED,
                Instant.now(),
                UUID.randomUUID(),
                "TRANSFER",
                UUID.randomUUID(),
                UUID.randomUUID(),
                UUID.randomUUID(),
                UUID.randomUUID(),
                new BigDecimal("250.0000"),
                "INR",
                "Transfer notify",
                "idem-notif-1",
                "corr-notif-1"
        );

        String payload = jsonMapper.writeValueAsString(event);
        kafkaTemplate.send("wallet.transactions", event.transactionId().toString(), payload).get();
        kafkaTemplate.send("wallet.transactions", event.transactionId().toString(), payload).get();

        Awaitility.await().atMost(Duration.ofSeconds(15))
                .until(() -> processedEventRepository.existsById(eventId));

        // Give consumer a brief window to consume the second duplicate message as well
        Thread.sleep(500);

        verify(notificationDispatcher, times(1))
                .dispatch(argThat(e -> eventId.equals(e.eventId())));
    }

    @Test
    void handlesConcurrentDuplicateProcessingSafely() throws Exception {
        UUID eventId = UUID.randomUUID();
        TransactionEvent event = new TransactionEvent(
                eventId,
                TransactionEventType.DEPOSIT_COMPLETED,
                Instant.now(),
                UUID.randomUUID(),
                "DEPOSIT",
                null,
                UUID.randomUUID(),
                null,
                UUID.randomUUID(),
                new BigDecimal("99.0000"),
                "USD",
                "Concurrent notify",
                "idem-conc-n",
                "corr-conc-n"
        );

        ExecutorService pool = Executors.newFixedThreadPool(4);
        CountDownLatch gate = new CountDownLatch(1);
        List<Future<Boolean>> futures = new ArrayList<>();
        for (int i = 0; i < 4; i++) {
            futures.add(pool.submit(() -> {
                gate.await();
                return notificationProcessor.process(event);
            }));
        }
        gate.countDown();

        int processedCount = 0;
        for (Future<Boolean> f : futures) {
            if (Boolean.TRUE.equals(f.get())) {
                processedCount++;
            }
        }
        pool.shutdown();

        assertEquals(1, processedCount);
        assertTrue(processedEventRepository.existsById(eventId));
        verify(notificationDispatcher, times(1))
                .dispatch(argThat(e -> eventId.equals(e.eventId())));
    }

    @Test
    void retriesTransientFailureRollsBackProcessedEventAndRoutesToDlt() throws Exception {
        UUID failingEventId = UUID.randomUUID();
        TransactionEvent failingEvent = new TransactionEvent(
                failingEventId,
                TransactionEventType.WITHDRAWAL_COMPLETED,
                Instant.now(),
                UUID.randomUUID(),
                "WITHDRAWAL",
                UUID.randomUUID(),
                null,
                UUID.randomUUID(),
                null,
                new BigDecimal("75.0000"),
                "USD",
                "Failing dispatch",
                "idem-fail-1",
                "corr-fail-1"
        );

        doThrow(new IllegalStateException("Simulated transient notification failure"))
                .when(notificationDispatcher)
                .dispatch(argThat(e -> failingEventId.equals(e.eventId())));

        kafkaTemplate.send("wallet.transactions", failingEvent.transactionId().toString(), jsonMapper.writeValueAsString(failingEvent)).get();

        Map<String, Object> consumerProps = KafkaTestUtils.consumerProps(
                KAFKA.getBootstrapServers(), "notif-dlt-verifier", true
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
            TransactionEvent dltEvent = jsonMapper.readValue(dltRecord.value(), TransactionEvent.class);
            assertEquals(failingEventId, dltEvent.eventId());
        }

        // Retried 3 times total (1 initial + 2 retries)
        verify(notificationDispatcher, times(3))
                .dispatch(argThat(e -> failingEventId.equals(e.eventId())));
        // Crucially, failed event was NOT marked as processed
        assertFalse(processedEventRepository.existsById(failingEventId));
    }

    @Test
    void dispatchesTransferFailedNotificationIdempotently() {
        UUID eventId = UUID.randomUUID();
        TransactionEvent failed = new TransactionEvent(
                eventId,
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
                "corr-failed-notif",
                "Insufficient funds"
        );

        assertTrue(notificationProcessor.process(failed));
        assertFalse(notificationProcessor.process(failed));
        verify(notificationDispatcher, times(1))
                .dispatch(argThat(e -> eventId.equals(e.eventId())));
    }
}
