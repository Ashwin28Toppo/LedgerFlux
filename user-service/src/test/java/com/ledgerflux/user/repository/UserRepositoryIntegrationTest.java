package com.ledgerflux.user.repository;

import com.ledgerflux.user.domain.User;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

import java.time.Instant;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Testcontainers(disabledWithoutDocker = true)
class UserRepositoryIntegrationTest {

    @Container
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:16-alpine")
            .withDatabaseName("user_db")
            .withUsername("ledgerflux")
            .withPassword("ledgerflux_test");

    @DynamicPropertySource
    static void configureDatasource(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void persistsAndFindsUserWithNormalizedEmail() {
        User user = new User(UUID.randomUUID(), "Alice@Example.com", "hashed-pw", "Alice");
        userRepository.saveAndFlush(user);

        var loaded = userRepository.findByEmailIgnoreCase("ALICE@example.com");
        assertTrue(loaded.isPresent());
        assertEquals("alice@example.com", loaded.get().getEmail());
    }

    @Test
    void enforcesUniqueEmailConstraint() {
        userRepository.saveAndFlush(new User(UUID.randomUUID(), "dup@example.com", "hash1", "User One"));

        User duplicate = new User(UUID.randomUUID(), "dup@example.com", "hash2", "User Two");
        assertThrows(DataIntegrityViolationException.class, () -> userRepository.saveAndFlush(duplicate));
    }

    @Test
    void enforcesStatusCheckConstraint() {
        assertThrows(DataIntegrityViolationException.class, () -> jdbcTemplate.update(
                "INSERT INTO users (id, email, password_hash, full_name, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
                UUID.randomUUID(),
                "badstatus@example.com",
                "hash",
                "Bad Status",
                "SUSPENDED",
                java.sql.Timestamp.from(Instant.now()),
                java.sql.Timestamp.from(Instant.now())
        ));
    }
}
