package com.ledgerflux.notification.repository;

import com.ledgerflux.notification.domain.ProcessedEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.UUID;

public interface ProcessedEventRepository extends JpaRepository<ProcessedEvent, UUID> {

    @Modifying
    @Query(value = """
            INSERT INTO processed_events (event_id, event_type, transaction_id, processed_at)
            VALUES (:eventId, :eventType, :transactionId, :processedAt)
            ON CONFLICT (event_id) DO NOTHING
            """, nativeQuery = true)
    int tryClaimEvent(
            @Param("eventId") UUID eventId,
            @Param("eventType") String eventType,
            @Param("transactionId") UUID transactionId,
            @Param("processedAt") Instant processedAt
    );
}
