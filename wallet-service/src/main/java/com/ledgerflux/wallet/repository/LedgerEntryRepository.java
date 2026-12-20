package com.ledgerflux.wallet.repository;

import com.ledgerflux.wallet.domain.LedgerEntry;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface LedgerEntryRepository extends JpaRepository<LedgerEntry, UUID> {

    List<LedgerEntry> findAllByTransactionIdOrderByCreatedAtAsc(UUID transactionId);
}
