package com.ledgerflux.transaction.service;

import com.ledgerflux.common.event.TransactionEvent;
import com.ledgerflux.common.event.TransactionEventType;
import com.ledgerflux.transaction.domain.TransactionHistory;
import com.ledgerflux.transaction.dto.PagedTransactionResponse;
import com.ledgerflux.transaction.dto.TransactionFilter;
import com.ledgerflux.transaction.dto.TransactionHistoryResponse;
import com.ledgerflux.transaction.exception.TransactionAccessDeniedException;
import com.ledgerflux.transaction.exception.TransactionNotFoundException;
import com.ledgerflux.transaction.repository.TransactionHistoryRepository;
import jakarta.persistence.criteria.Predicate;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Service
public class TransactionHistoryService {

    private static final Logger log = LoggerFactory.getLogger(TransactionHistoryService.class);
    private static final int MAX_PAGE_SIZE = 100;
    private static final Set<String> ALLOWED_TYPES = Set.of("DEPOSIT", "WITHDRAWAL", "TRANSFER");

    private final TransactionHistoryRepository repository;
    private final TransactionTemplate transactionTemplate;

    public TransactionHistoryService(
            TransactionHistoryRepository repository,
            TransactionTemplate transactionTemplate) {
        this.repository = repository;
        this.transactionTemplate = transactionTemplate;
    }

    public boolean recordEvent(TransactionEvent event) {
        validateEvent(event);
        if (event.eventType() == TransactionEventType.TRANSFER_FAILED) {
            log.debug("Ignoring TRANSFER_FAILED event in transaction-history eventId={} transactionId={}",
                    event.eventId(), event.transactionId());
            return false;
        }
        try {
            Boolean inserted = transactionTemplate.execute(status -> {
                if (repository.existsByEventId(event.eventId())) {
                    return false;
                }
                repository.saveAndFlush(TransactionHistory.fromEvent(event));
                return true;
            });
            return Boolean.TRUE.equals(inserted);
        } catch (DataIntegrityViolationException ex) {
            if (repository.existsByEventId(event.eventId())) {
                log.info("Duplicate TransactionEvent ignored concurrently eventId={} transactionId={}",
                        event.eventId(), event.transactionId());
                return false;
            }
            throw ex;
        }
    }

    @Transactional(readOnly = true)
    public PagedTransactionResponse listTransactions(UUID userId, TransactionFilter filter, Pageable pageable) {
        validateFilter(filter);
        Pageable stablePageable = sanitizePageable(pageable);
        Specification<TransactionHistory> spec = buildSpecification(userId, filter);
        Page<TransactionHistoryResponse> page = repository.findAll(spec, stablePageable)
                .map(TransactionHistoryResponse::from);
        return PagedTransactionResponse.from(page);
    }

    @Transactional(readOnly = true)
    public TransactionHistoryResponse getTransaction(UUID userId, UUID transactionId) {
        TransactionHistory entity = repository.findByTransactionId(transactionId)
                .orElseThrow(() -> new TransactionNotFoundException(transactionId));
        if (!entity.isVisibleTo(userId)) {
            throw new TransactionAccessDeniedException(transactionId);
        }
        return TransactionHistoryResponse.from(entity);
    }

    private static void validateEvent(TransactionEvent event) {
        if (event == null
                || event.eventId() == null
                || event.transactionId() == null
                || event.eventType() == null
                || event.transactionType() == null
                || event.amount() == null
                || event.amount().compareTo(BigDecimal.ZERO) <= 0
                || event.currency() == null
                || event.currency().isBlank()
                || event.occurredAt() == null) {
            throw new IllegalArgumentException("Invalid TransactionEvent payload");
        }
    }

    private static void validateFilter(TransactionFilter filter) {
        if (filter == null) {
            return;
        }
        if (filter.transactionType() != null && !filter.transactionType().isBlank()) {
            String normalizedType = filter.transactionType().trim().toUpperCase(Locale.ROOT);
            if (!ALLOWED_TYPES.contains(normalizedType)) {
                throw new IllegalArgumentException("Unsupported transaction type filter: " + filter.transactionType());
            }
        }
        if (filter.currency() != null && !filter.currency().isBlank()) {
            String normalizedCurrency = filter.currency().trim().toUpperCase(Locale.ROOT);
            if (normalizedCurrency.length() != 3) {
                throw new IllegalArgumentException("Currency filter must be a 3-letter ISO-4217 code");
            }
        }
        if (filter.from() != null && filter.to() != null && filter.from().isAfter(filter.to())) {
            throw new IllegalArgumentException("'from' timestamp must not be after 'to' timestamp");
        }
    }

    private static Pageable sanitizePageable(Pageable pageable) {
        int pageNumber = pageable != null ? Math.max(0, pageable.getPageNumber()) : 0;
        int pageSize = pageable != null ? Math.min(Math.max(1, pageable.getPageSize()), MAX_PAGE_SIZE) : 20;
        Sort stableSort = Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"));
        return PageRequest.of(pageNumber, pageSize, stableSort);
    }

    private static Specification<TransactionHistory> buildSpecification(UUID userId, TransactionFilter filter) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.or(
                    cb.equal(root.get("sourceUserId"), userId),
                    cb.equal(root.get("targetUserId"), userId)
            ));

            if (filter != null) {
                if (filter.transactionType() != null && !filter.transactionType().isBlank()) {
                    predicates.add(cb.equal(
                            root.get("transactionType"),
                            filter.transactionType().trim().toUpperCase(Locale.ROOT)
                    ));
                }
                if (filter.currency() != null && !filter.currency().isBlank()) {
                    predicates.add(cb.equal(
                            root.get("currency"),
                            filter.currency().trim().toUpperCase(Locale.ROOT)
                    ));
                }
                if (filter.walletId() != null) {
                    predicates.add(cb.or(
                            cb.equal(root.get("sourceWalletId"), filter.walletId()),
                            cb.equal(root.get("targetWalletId"), filter.walletId())
                    ));
                }
                if (filter.from() != null) {
                    predicates.add(cb.greaterThanOrEqualTo(root.get("occurredAt"), filter.from()));
                }
                if (filter.to() != null) {
                    predicates.add(cb.lessThanOrEqualTo(root.get("occurredAt"), filter.to()));
                }
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }
}
