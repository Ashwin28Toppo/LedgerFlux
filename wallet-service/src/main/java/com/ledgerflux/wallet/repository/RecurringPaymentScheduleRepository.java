package com.ledgerflux.wallet.repository;

import com.ledgerflux.wallet.domain.RecurringPaymentSchedule;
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

public interface RecurringPaymentScheduleRepository extends JpaRepository<RecurringPaymentSchedule, UUID> {

    Page<RecurringPaymentSchedule> findByUserIdOrderByCreatedAtDesc(UUID userId, Pageable pageable);

    Optional<RecurringPaymentSchedule> findByIdAndUserId(UUID id, UUID userId);

    Optional<RecurringPaymentSchedule> findByUserIdAndIdempotencyKey(UUID userId, String idempotencyKey);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT r FROM RecurringPaymentSchedule r WHERE r.id = :id")
    Optional<RecurringPaymentSchedule> findByIdForUpdate(@Param("id") UUID id);

    @Query(
            value = """
                    SELECT * FROM recurring_payment_schedules
                    WHERE status = 'ACTIVE'
                      AND next_execution_at IS NOT NULL
                      AND next_execution_at <= :now
                    ORDER BY next_execution_at ASC, created_at ASC
                    LIMIT :batchSize
                    FOR UPDATE SKIP LOCKED
                    """,
            nativeQuery = true
    )
    List<RecurringPaymentSchedule> claimDueSchedules(@Param("now") Instant now, @Param("batchSize") int batchSize);
}
