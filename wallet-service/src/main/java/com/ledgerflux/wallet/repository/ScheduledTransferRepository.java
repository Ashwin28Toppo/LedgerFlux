package com.ledgerflux.wallet.repository;

import com.ledgerflux.wallet.domain.ScheduledTransfer;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface ScheduledTransferRepository extends JpaRepository<ScheduledTransfer, UUID> {

    Page<ScheduledTransfer> findByUserIdOrderByCreatedAtDesc(UUID userId, Pageable pageable);

    Optional<ScheduledTransfer> findByIdAndUserId(UUID id, UUID userId);

    Optional<ScheduledTransfer> findByUserIdAndIdempotencyKey(UUID userId, String idempotencyKey);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT st FROM ScheduledTransfer st WHERE st.id = :id")
    Optional<ScheduledTransfer> findByIdForUpdate(@Param("id") UUID id);
}
