package com.ledgerflux.transaction.repository;

import com.ledgerflux.transaction.domain.TransactionHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.util.Optional;
import java.util.UUID;

public interface TransactionHistoryRepository
        extends JpaRepository<TransactionHistory, UUID>, JpaSpecificationExecutor<TransactionHistory> {

    boolean existsByEventId(UUID eventId);

    Optional<TransactionHistory> findByTransactionId(UUID transactionId);
}
