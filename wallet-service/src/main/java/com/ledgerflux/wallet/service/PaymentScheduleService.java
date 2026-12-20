package com.ledgerflux.wallet.service;

import com.ledgerflux.wallet.domain.ExecutionAttemptStatus;
import com.ledgerflux.wallet.domain.MoneyValidator;
import com.ledgerflux.wallet.domain.PaymentExecutionAttempt;
import com.ledgerflux.wallet.domain.RecurringPaymentSchedule;
import com.ledgerflux.wallet.domain.ScheduledTransfer;
import com.ledgerflux.wallet.domain.Wallet;
import com.ledgerflux.wallet.dto.CreateRecurringScheduleRequest;
import com.ledgerflux.wallet.dto.CreateScheduledTransferRequest;
import com.ledgerflux.wallet.dto.PagedResponse;
import com.ledgerflux.wallet.dto.PaymentExecutionResponse;
import com.ledgerflux.wallet.dto.RecurringScheduleResponse;
import com.ledgerflux.wallet.dto.ScheduledTransferResponse;
import com.ledgerflux.wallet.exception.IdempotencyConflictException;
import com.ledgerflux.wallet.exception.InvalidScheduleTimeException;
import com.ledgerflux.wallet.exception.InvalidTransferException;
import com.ledgerflux.wallet.exception.MissingIdempotencyKeyException;
import com.ledgerflux.wallet.exception.ScheduledPaymentAccessDeniedException;
import com.ledgerflux.wallet.exception.ScheduledPaymentNotFoundException;
import com.ledgerflux.wallet.exception.WalletAccessDeniedException;
import com.ledgerflux.wallet.exception.WalletNotFoundException;
import com.ledgerflux.wallet.repository.PaymentExecutionAttemptRepository;
import com.ledgerflux.wallet.repository.RecurringPaymentScheduleRepository;
import com.ledgerflux.wallet.repository.ScheduledTransferRepository;
import com.ledgerflux.wallet.repository.WalletRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.Currency;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;

@Service
public class PaymentScheduleService {

    private static final int MAX_PAGE_SIZE = 100;

    private final ScheduledTransferRepository scheduledTransferRepository;
    private final RecurringPaymentScheduleRepository recurringScheduleRepository;
    private final PaymentExecutionAttemptRepository executionAttemptRepository;
    private final WalletRepository walletRepository;
    private final TransactionTemplate transactionTemplate;

    public PaymentScheduleService(
            ScheduledTransferRepository scheduledTransferRepository,
            RecurringPaymentScheduleRepository recurringScheduleRepository,
            PaymentExecutionAttemptRepository executionAttemptRepository,
            WalletRepository walletRepository,
            TransactionTemplate transactionTemplate) {
        this.scheduledTransferRepository = scheduledTransferRepository;
        this.recurringScheduleRepository = recurringScheduleRepository;
        this.executionAttemptRepository = executionAttemptRepository;
        this.walletRepository = walletRepository;
        this.transactionTemplate = transactionTemplate;
    }

    public ScheduledTransferResponse createScheduledTransfer(
            UUID userId,
            CreateScheduledTransferRequest request,
            String rawIdempotencyKey,
            String correlationId) {
        String idempotencyKey = validateIdempotencyKey(rawIdempotencyKey);
        if (request.sourceWalletId().equals(request.targetWalletId())) {
            throw new InvalidTransferException("Source and target wallets must be different");
        }
        Instant now = Instant.now();
        if (!request.scheduledAt().isAfter(now)) {
            throw new InvalidScheduleTimeException("Scheduled execution time must be in the future");
        }

        String description = normalizeDescription(request.description());
        String requestHash = hashRequest(
                "SCHEDULED_TRANSFER",
                userId,
                request.sourceWalletId(),
                request.targetWalletId(),
                request.amount(),
                null,
                request.scheduledAt(),
                null,
                description
        );

        var existing = scheduledTransferRepository.findByUserIdAndIdempotencyKey(userId, idempotencyKey);
        if (existing.isPresent()) {
            ScheduledTransfer found = existing.get();
            if (!found.getRequestHash().equals(requestHash)) {
                throw new IdempotencyConflictException(
                        "Idempotency-Key '" + idempotencyKey + "' was already used with a different request payload");
            }
            return ScheduledTransferResponse.from(found);
        }

        try {
            return transactionTemplate.execute(status -> {
                Wallet sourceWallet = walletRepository.findById(request.sourceWalletId())
                        .orElseThrow(() -> new WalletNotFoundException(request.sourceWalletId()));
                if (!sourceWallet.getUserId().equals(userId)) {
                    throw new WalletAccessDeniedException(sourceWallet.getId());
                }
                sourceWallet.requireActive();

                Wallet targetWallet = walletRepository.findById(request.targetWalletId())
                        .orElseThrow(() -> new WalletNotFoundException(request.targetWalletId()));
                targetWallet.requireActive();

                if (!sourceWallet.getCurrency().equals(targetWallet.getCurrency())) {
                    throw new InvalidTransferException(
                            "Currency mismatch between source wallet (" + sourceWallet.getCurrency()
                                    + ") and target wallet (" + targetWallet.getCurrency() + ")");
                }

                Currency currency = MoneyValidator.validateCurrency(sourceWallet.getCurrency());
                BigDecimal normalizedAmount = MoneyValidator.validateAndNormalizeAmount(request.amount(), currency);

                ScheduledTransfer transfer = new ScheduledTransfer(
                        UUID.randomUUID(),
                        userId,
                        sourceWallet.getId(),
                        targetWallet.getId(),
                        normalizedAmount,
                        sourceWallet.getCurrency(),
                        description,
                        request.scheduledAt(),
                        idempotencyKey,
                        requestHash
                );
                scheduledTransferRepository.saveAndFlush(transfer);

                PaymentExecutionAttempt attempt = PaymentExecutionAttempt.forScheduledTransfer(transfer, correlationId);
                executionAttemptRepository.saveAndFlush(attempt);

                return ScheduledTransferResponse.from(transfer);
            });
        } catch (DataIntegrityViolationException ex) {
            ScheduledTransfer found = scheduledTransferRepository.findByUserIdAndIdempotencyKey(userId, idempotencyKey)
                    .orElseThrow(() -> ex);
            if (!found.getRequestHash().equals(requestHash)) {
                throw new IdempotencyConflictException(
                        "Idempotency-Key '" + idempotencyKey + "' was already used with a different request payload");
            }
            return ScheduledTransferResponse.from(found);
        }
    }

    public PagedResponse<ScheduledTransferResponse> listScheduledTransfers(UUID userId, Pageable pageable) {
        Page<ScheduledTransfer> page = scheduledTransferRepository.findByUserIdOrderByCreatedAtDesc(
                userId, sanitizePageable(pageable));
        return PagedResponse.from(page, ScheduledTransferResponse::from);
    }

    public ScheduledTransferResponse getScheduledTransfer(UUID userId, UUID id) {
        ScheduledTransfer transfer = scheduledTransferRepository.findById(id)
                .orElseThrow(() -> new ScheduledPaymentNotFoundException("Scheduled transfer not found: " + id));
        if (!transfer.getUserId().equals(userId)) {
            throw new ScheduledPaymentAccessDeniedException("Access denied to scheduled transfer: " + id);
        }
        return ScheduledTransferResponse.from(transfer);
    }

    public ScheduledTransferResponse cancelScheduledTransfer(UUID userId, UUID id) {
        return transactionTemplate.execute(status -> {
            ScheduledTransfer transfer = scheduledTransferRepository.findByIdForUpdate(id)
                    .orElseThrow(() -> new ScheduledPaymentNotFoundException("Scheduled transfer not found: " + id));
            if (!transfer.getUserId().equals(userId)) {
                throw new ScheduledPaymentAccessDeniedException("Access denied to scheduled transfer: " + id);
            }
            Instant now = Instant.now();
            transfer.cancel(now);
            scheduledTransferRepository.save(transfer);

            executionAttemptRepository.findByScheduledTransferIdForUpdate(transfer.getId())
                    .ifPresent(attempt -> {
                        attempt.cancel();
                        executionAttemptRepository.save(attempt);
                    });

            return ScheduledTransferResponse.from(transfer);
        });
    }

    public RecurringScheduleResponse createRecurringSchedule(
            UUID userId,
            CreateRecurringScheduleRequest request,
            String rawIdempotencyKey) {
        String idempotencyKey = validateIdempotencyKey(rawIdempotencyKey);
        if (request.sourceWalletId().equals(request.targetWalletId())) {
            throw new InvalidTransferException("Source and target wallets must be different");
        }
        Instant now = Instant.now();
        if (!request.startAt().isAfter(now)) {
            throw new InvalidScheduleTimeException("Recurring start date/time must be in the future");
        }
        if (request.endAt() != null && request.endAt().isBefore(request.startAt())) {
            throw new InvalidScheduleTimeException("Recurring end date/time must be on or after start date/time");
        }

        Currency requestedCurrency = MoneyValidator.validateCurrency(request.currency());
        String description = normalizeDescription(request.description());
        String requestHash = hashRequest(
                "RECURRING_SCHEDULE",
                userId,
                request.sourceWalletId(),
                request.targetWalletId(),
                request.amount(),
                request.frequency().name(),
                request.startAt(),
                request.endAt(),
                description
        );

        var existing = recurringScheduleRepository.findByUserIdAndIdempotencyKey(userId, idempotencyKey);
        if (existing.isPresent()) {
            RecurringPaymentSchedule found = existing.get();
            if (!found.getRequestHash().equals(requestHash)) {
                throw new IdempotencyConflictException(
                        "Idempotency-Key '" + idempotencyKey + "' was already used with a different request payload");
            }
            return RecurringScheduleResponse.from(found);
        }

        try {
            return transactionTemplate.execute(status -> {
                Wallet sourceWallet = walletRepository.findById(request.sourceWalletId())
                        .orElseThrow(() -> new WalletNotFoundException(request.sourceWalletId()));
                if (!sourceWallet.getUserId().equals(userId)) {
                    throw new WalletAccessDeniedException(sourceWallet.getId());
                }
                sourceWallet.requireActive();

                Wallet targetWallet = walletRepository.findById(request.targetWalletId())
                        .orElseThrow(() -> new WalletNotFoundException(request.targetWalletId()));
                targetWallet.requireActive();

                if (!sourceWallet.getCurrency().equals(targetWallet.getCurrency())) {
                    throw new InvalidTransferException(
                            "Currency mismatch between source wallet (" + sourceWallet.getCurrency()
                                    + ") and target wallet (" + targetWallet.getCurrency() + ")");
                }
                if (!sourceWallet.getCurrency().equals(requestedCurrency.getCurrencyCode())) {
                    throw new InvalidTransferException(
                            "Requested currency (" + requestedCurrency.getCurrencyCode()
                                    + ") does not match wallet currency (" + sourceWallet.getCurrency() + ")");
                }

                BigDecimal normalizedAmount = MoneyValidator.validateAndNormalizeAmount(request.amount(), requestedCurrency);

                RecurringPaymentSchedule schedule = new RecurringPaymentSchedule(
                        UUID.randomUUID(),
                        userId,
                        sourceWallet.getId(),
                        targetWallet.getId(),
                        normalizedAmount,
                        requestedCurrency.getCurrencyCode(),
                        request.frequency(),
                        description,
                        request.startAt(),
                        request.endAt(),
                        idempotencyKey,
                        requestHash
                );
                recurringScheduleRepository.saveAndFlush(schedule);
                return RecurringScheduleResponse.from(schedule);
            });
        } catch (DataIntegrityViolationException ex) {
            RecurringPaymentSchedule found = recurringScheduleRepository.findByUserIdAndIdempotencyKey(userId, idempotencyKey)
                    .orElseThrow(() -> ex);
            if (!found.getRequestHash().equals(requestHash)) {
                throw new IdempotencyConflictException(
                        "Idempotency-Key '" + idempotencyKey + "' was already used with a different request payload");
            }
            return RecurringScheduleResponse.from(found);
        }
    }

    public PagedResponse<RecurringScheduleResponse> listRecurringSchedules(UUID userId, Pageable pageable) {
        Page<RecurringPaymentSchedule> page = recurringScheduleRepository.findByUserIdOrderByCreatedAtDesc(
                userId, sanitizePageable(pageable));
        return PagedResponse.from(page, RecurringScheduleResponse::from);
    }

    public RecurringScheduleResponse getRecurringSchedule(UUID userId, UUID id) {
        RecurringPaymentSchedule schedule = recurringScheduleRepository.findById(id)
                .orElseThrow(() -> new ScheduledPaymentNotFoundException("Recurring payment schedule not found: " + id));
        if (!schedule.getUserId().equals(userId)) {
            throw new ScheduledPaymentAccessDeniedException("Access denied to recurring payment schedule: " + id);
        }
        return RecurringScheduleResponse.from(schedule);
    }

    public RecurringScheduleResponse cancelRecurringSchedule(UUID userId, UUID id) {
        return transactionTemplate.execute(status -> {
            RecurringPaymentSchedule schedule = recurringScheduleRepository.findByIdForUpdate(id)
                    .orElseThrow(() -> new ScheduledPaymentNotFoundException("Recurring payment schedule not found: " + id));
            if (!schedule.getUserId().equals(userId)) {
                throw new ScheduledPaymentAccessDeniedException("Access denied to recurring payment schedule: " + id);
            }
            schedule.cancel(Instant.now());
            recurringScheduleRepository.save(schedule);

            List<PaymentExecutionAttempt> pendingAttempts =
                    executionAttemptRepository.findScheduledByRecurringScheduleIdForUpdate(schedule.getId());
            for (PaymentExecutionAttempt attempt : pendingAttempts) {
                attempt.cancel();
            }
            if (!pendingAttempts.isEmpty()) {
                executionAttemptRepository.saveAll(pendingAttempts);
            }

            return RecurringScheduleResponse.from(schedule);
        });
    }

    public PagedResponse<PaymentExecutionResponse> listExecutionHistory(
            UUID userId,
            UUID scheduledTransferId,
            UUID recurringScheduleId,
            ExecutionAttemptStatus status,
            Pageable pageable) {
        Page<PaymentExecutionAttempt> page = executionAttemptRepository.findFilteredByUserId(
                userId,
                scheduledTransferId,
                recurringScheduleId,
                status,
                sanitizePageable(pageable)
        );
        return PagedResponse.from(page, PaymentExecutionResponse::from);
    }

    private static Pageable sanitizePageable(Pageable pageable) {
        if (pageable == null || pageable.isUnpaged()) {
            return PageRequest.of(0, 20);
        }
        int page = Math.max(0, pageable.getPageNumber());
        int size = Math.min(Math.max(1, pageable.getPageSize()), MAX_PAGE_SIZE);
        return PageRequest.of(page, size);
    }

    private static String validateIdempotencyKey(String rawKey) {
        if (rawKey == null || rawKey.isBlank()) {
            throw new MissingIdempotencyKeyException();
        }
        String trimmed = rawKey.trim();
        if (trimmed.length() > 128) {
            throw new IllegalArgumentException("Idempotency-Key must not exceed 128 characters");
        }
        return trimmed;
    }

    private static String normalizeDescription(String description) {
        if (description == null) {
            return null;
        }
        String trimmed = description.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private static String hashRequest(
            String kind,
            UUID userId,
            UUID sourceWalletId,
            UUID targetWalletId,
            BigDecimal amount,
            String frequency,
            Instant primaryTime,
            Instant endTime,
            String description) {
        String canonical = String.join("|",
                kind,
                userId.toString(),
                sourceWalletId.toString(),
                targetWalletId.toString(),
                amount.stripTrailingZeros().toPlainString(),
                frequency != null ? frequency : "",
                primaryTime.toString(),
                endTime != null ? endTime.toString() : "",
                description != null ? description : ""
        );
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(canonical.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 not available", e);
        }
    }
}
