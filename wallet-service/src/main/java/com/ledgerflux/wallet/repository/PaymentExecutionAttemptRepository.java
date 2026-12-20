package com.ledgerflux.wallet.repository;

import com.ledgerflux.wallet.domain.ExecutionAttemptStatus;
import com.ledgerflux.wallet.domain.PaymentExecutionAttempt;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PaymentExecutionAttemptRepository extends JpaRepository<PaymentExecutionAttempt, UUID> {

    @Query(
            value = """
                    SELECT * FROM payment_execution_attempts
                    WHERE status = 'SCHEDULED'
                      AND scheduled_for <= :now
                    ORDER BY scheduled_for ASC, created_at ASC
                    LIMIT :batchSize
                    FOR UPDATE SKIP LOCKED
                    """,
            nativeQuery = true
    )
    List<PaymentExecutionAttempt> claimDueAttempts(@Param("now") Instant now, @Param("batchSize") int batchSize);

    @Query(
            value = """
                    SELECT * FROM payment_execution_attempts
                    WHERE status = 'PROCESSING'
                      AND processing_started_at IS NOT NULL
                      AND processing_started_at <= :staleBefore
                    ORDER BY processing_started_at ASC
                    LIMIT :batchSize
                    FOR UPDATE SKIP LOCKED
                    """,
            nativeQuery = true
    )
    List<PaymentExecutionAttempt> claimStaleProcessingAttempts(
            @Param("staleBefore") Instant staleBefore,
            @Param("batchSize") int batchSize
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT a FROM PaymentExecutionAttempt a WHERE a.scheduledTransferId = :scheduledTransferId")
    Optional<PaymentExecutionAttempt> findByScheduledTransferIdForUpdate(
            @Param("scheduledTransferId") UUID scheduledTransferId
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT a FROM PaymentExecutionAttempt a WHERE a.recurringScheduleId = :recurringScheduleId AND a.status = 'SCHEDULED'")
    List<PaymentExecutionAttempt> findScheduledByRecurringScheduleIdForUpdate(
            @Param("recurringScheduleId") UUID recurringScheduleId
    );

    @Query("""
            SELECT a FROM PaymentExecutionAttempt a
            WHERE a.userId = :userId
              AND (:scheduledTransferId IS NULL OR a.scheduledTransferId = :scheduledTransferId)
              AND (:recurringScheduleId IS NULL OR a.recurringScheduleId = :recurringScheduleId)
              AND (:status IS NULL OR a.status = :status)
            ORDER BY a.createdAt DESC, a.id DESC
            """)
    Page<PaymentExecutionAttempt> findFilteredByUserId(
            @Param("userId") UUID userId,
            @Param("scheduledTransferId") UUID scheduledTransferId,
            @Param("recurringScheduleId") UUID recurringScheduleId,
            @Param("status") ExecutionAttemptStatus status,
            Pageable pageable
    );
}
