package com.ledgerflux.wallet;

import com.ledgerflux.common.event.TransactionEvent;
import com.ledgerflux.common.event.TransactionEventType;
import com.ledgerflux.wallet.domain.OutboxEvent;
import com.ledgerflux.wallet.domain.OutboxStatus;
import com.ledgerflux.wallet.dto.CreateWalletRequest;
import com.ledgerflux.wallet.dto.DepositRequest;
import com.ledgerflux.wallet.dto.TransactionResult;
import com.ledgerflux.wallet.dto.WalletResponse;
import com.ledgerflux.wallet.outbox.OutboxPublisher;
import com.ledgerflux.wallet.repository.OutboxEventRepository;
import com.ledgerflux.wallet.service.FinancialTransactionService;
import com.ledgerflux.wallet.service.WalletService;
import org.apache.kafka.clients.consumer.ConsumerConfig;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.common.serialization.StringDeserializer;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.kafka.core.DefaultKafkaConsumerFactory;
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
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

@SpringBootTest(properties = {
        "ledgerflux.jwt.secret=ledgerflux-test-jwt-secret-key-at-least-32-bytes",
        "ledgerflux.jwt.issuer=https://auth.ledgerflux.local",
        "ledgerflux.outbox.enabled=false"
})
@Testcontainers(disabledWithoutDocker = true)
class OutboxKafkaIntegrationTest {

    @Container
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:16-alpine")
            .withDatabaseName("wallet_db")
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
    private WalletService walletService;

    @Autowired
    private FinancialTransactionService transactionService;

    @Autowired
    private OutboxPublisher outboxPublisher;

    @Autowired
    private OutboxEventRepository outboxEventRepository;

    @Autowired
    private JsonMapper jsonMapper;

    @Test
    void publishesOutboxEventToKafkaAndMarksPublished() {
        UUID userId = UUID.randomUUID();
        WalletResponse wallet = walletService.createWallet(userId, new CreateWalletRequest("INR"));
        TransactionResult tx = transactionService.deposit(
                userId, wallet.id(), new DepositRequest(new BigDecimal("500.00"), "Kafka test"), "kafka-idem-1", "corr-kafka-1"
        );

        int published = outboxPublisher.publishPendingBatch();
        assertEquals(1, published);

        List<OutboxEvent> events = outboxEventRepository.findAllByAggregateIdOrderByCreatedAtAsc(tx.response().transactionId());
        assertEquals(1, events.size());
        assertEquals(OutboxStatus.PUBLISHED, events.get(0).getStatus());

        Map<String, Object> consumerProps = KafkaTestUtils.consumerProps(
                KAFKA.getBootstrapServers(), "wallet-outbox-test-group", true
        );
        consumerProps.put(ConsumerConfig.AUTO_OFFSET_RESET_CONFIG, "earliest");
        consumerProps.put(ConsumerConfig.KEY_DESERIALIZER_CLASS_CONFIG, StringDeserializer.class);
        consumerProps.put(ConsumerConfig.VALUE_DESERIALIZER_CLASS_CONFIG, StringDeserializer.class);

        try (var consumer = new DefaultKafkaConsumerFactory<String, String>(consumerProps).createConsumer()) {
            consumer.subscribe(List.of("wallet.transactions"));
            ConsumerRecord<String, String> record = KafkaTestUtils.getSingleRecord(consumer, "wallet.transactions", Duration.ofSeconds(10));
            assertNotNull(record);
            TransactionEvent event = jsonMapper.readValue(record.value(), TransactionEvent.class);
            assertEquals(TransactionEventType.DEPOSIT_COMPLETED, event.eventType());
            assertEquals(tx.response().transactionId(), event.transactionId());
            assertEquals(new BigDecimal("500.0000"), event.amount());
            assertEquals("INR", event.currency());
            assertEquals("corr-kafka-1", event.correlationId());
        }
    }
}
