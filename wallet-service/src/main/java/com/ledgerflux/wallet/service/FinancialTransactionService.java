package com.ledgerflux.wallet.service;

import com.ledgerflux.common.event.TransactionEvent;
import com.ledgerflux.common.event.TransactionEventType;
import com.ledgerflux.wallet.domain.DoubleEntryFactory;
import com.ledgerflux.wallet.domain.LedgerEntry;
import com.ledgerflux.wallet.domain.LedgerTransaction;
import com.ledgerflux.wallet.domain.MoneyValidator;
import com.ledgerflux.wallet.domain.OutboxEvent;
import com.ledgerflux.wallet.domain.TransactionType;
import com.ledgerflux.wallet.domain.Wallet;
import com.ledgerflux.wallet.dto.DepositRequest;
import com.ledgerflux.wallet.dto.TransactionResponse;
import com.ledgerflux.wallet.dto.TransactionResult;
import com.ledgerflux.wallet.dto.TransferRequest;
import com.ledgerflux.wallet.dto.WithdrawRequest;
import com.ledgerflux.wallet.exception.IdempotencyConflictException;
import com.ledgerflux.wallet.exception.InvalidTransferException;
import com.ledgerflux.wallet.exception.MissingIdempotencyKeyException;
import com.ledgerflux.wallet.exception.WalletAccessDeniedException;
import com.ledgerflux.wallet.exception.WalletNotFoundException;
import com.ledgerflux.wallet.repository.LedgerEntryRepository;
import com.ledgerflux.wallet.repository.LedgerTransactionRepository;
import com.ledgerflux.wallet.repository.OutboxEventRepository;
import com.ledgerflux.wallet.repository.WalletRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Currency;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
public class FinancialTransactionService {

    private static final int MAX_IDEMPOTENCY_KEY_LENGTH = 128;
    private static final String AGGREGATE_TYPE = "WALLET_TRANSACTION";

    private final WalletRepository walletRepository;
    private final LedgerTransactionRepository transactionRepository;
    private final LedgerEntryRepository entryRepository;
    private final OutboxEventRepository outboxEventRepository;
    private final TransactionTemplate transactionTemplate;
    private final JsonMapper jsonMapper;
    private final String walletTransactionsTopic;

    public FinancialTransactionService(
            WalletRepository walletRepository,
            LedgerTransactionRepository transactionRepository,
            LedgerEntryRepository entryRepository,
            OutboxEventRepository outboxEventRepository,
            TransactionTemplate transactionTemplate,
            JsonMapper jsonMapper,
            @Value("${ledgerflux.kafka.topics.wallet-transactions:wallet.transactions}") String walletTransactionsTopic) {
        this.walletRepository = walletRepository;
        this.transactionRepository = transactionRepository;
        this.entryRepository = entryRepository;
        this.outboxEventRepository = outboxEventRepository;
        this.transactionTemplate = transactionTemplate;
        this.jsonMapper = jsonMapper;
        this.walletTransactionsTopic = walletTransactionsTopic;
    }

    public TransactionResult deposit(
            UUID userId,
            UUID walletId,
            DepositRequest request,
            String rawIdempotencyKey,
            String correlationId) {
        String idempotencyKey = validateIdempotencyKey(rawIdempotencyKey);
        String description = normalizeDescription(request.description());
        String requestHash = hashRequest(
                "DEPOSIT", userId, null, walletId, request.amount(), description
        );

        return executeIdempotent(userId, idempotencyKey, requestHash, () -> {
            Wallet wallet = lockOwnedWallet(userId, walletId);
            wallet.requireActive();

            Currency currency = MoneyValidator.validateCurrency(wallet.getCurrency());
            BigDecimal amount = MoneyValidator.validateAndNormalizeAmount(request.amount(), currency);

            wallet.credit(amount);
            walletRepository.save(wallet);

            UUID transactionId = UUID.randomUUID();
            LedgerTransaction tx = new LedgerTransaction(
                    transactionId,
                    TransactionType.DEPOSIT,
                    null,
                    wallet.getId(),
                    amount,
                    wallet.getCurrency(),
                    description,
                    idempotencyKey,
                    requestHash,
                    userId,
                    correlationId
            );
            transactionRepository.saveAndFlush(tx);

            List<LedgerEntry> entries = DoubleEntryFactory.forDeposit(
                    transactionId, wallet.getId(), amount, wallet.getCurrency()
            );
            entryRepository.saveAll(entries);

            persistOutboxEvent(
                    tx,
                    TransactionEventType.DEPOSIT_COMPLETED,
                    null,
                    wallet.getUserId(),
                    wallet.getId().toString()
            );
            return TransactionResponse.from(tx);
        });
    }

    public TransactionResult withdraw(
            UUID userId,
            UUID walletId,
            WithdrawRequest request,
            String rawIdempotencyKey,
            String correlationId) {
        String idempotencyKey = validateIdempotencyKey(rawIdempotencyKey);
        String description = normalizeDescription(request.description());
        String requestHash = hashRequest(
                "WITHDRAWAL", userId, walletId, null, request.amount(), description
        );

        return executeIdempotent(userId, idempotencyKey, requestHash, () -> {
            Wallet wallet = lockOwnedWallet(userId, walletId);
            wallet.requireActive();

            Currency currency = MoneyValidator.validateCurrency(wallet.getCurrency());
            BigDecimal amount = MoneyValidator.validateAndNormalizeAmount(request.amount(), currency);

            wallet.debit(amount);
            walletRepository.save(wallet);

            UUID transactionId = UUID.randomUUID();
            LedgerTransaction tx = new LedgerTransaction(
                    transactionId,
                    TransactionType.WITHDRAWAL,
                    wallet.getId(),
                    null,
                    amount,
                    wallet.getCurrency(),
                    description,
                    idempotencyKey,
                    requestHash,
                    userId,
                    correlationId
            );
            transactionRepository.saveAndFlush(tx);

            List<LedgerEntry> entries = DoubleEntryFactory.forWithdrawal(
                    transactionId, wallet.getId(), amount, wallet.getCurrency()
            );
            entryRepository.saveAll(entries);

            persistOutboxEvent(
                    tx,
                    TransactionEventType.WITHDRAWAL_COMPLETED,
                    wallet.getUserId(),
                    null,
                    wallet.getId().toString()
            );
            return TransactionResponse.from(tx);
        });
    }

    public TransactionResult transfer(
            UUID userId,
            TransferRequest request,
            String rawIdempotencyKey,
            String correlationId) {
        String idempotencyKey = validateIdempotencyKey(rawIdempotencyKey);
        if (request.sourceWalletId().equals(request.targetWalletId())) {
            throw new InvalidTransferException("Source and target wallets must be different");
        }

        String description = normalizeDescription(request.description());
        String requestHash = hashRequest(
                "TRANSFER", userId, request.sourceWalletId(), request.targetWalletId(), request.amount(), description
        );

        return executeIdempotent(userId, idempotencyKey, requestHash, () -> {
            UUID firstId = request.sourceWalletId().compareTo(request.targetWalletId()) <= 0
                    ? request.sourceWalletId()
                    : request.targetWalletId();
            UUID secondId = firstId.equals(request.sourceWalletId())
                    ? request.targetWalletId()
                    : request.sourceWalletId();

            Wallet firstLocked = walletRepository.findByIdForUpdate(firstId)
                    .orElseThrow(() -> new WalletNotFoundException(firstId));
            Wallet secondLocked = walletRepository.findByIdForUpdate(secondId)
                    .orElseThrow(() -> new WalletNotFoundException(secondId));

            Wallet sourceWallet = firstLocked.getId().equals(request.sourceWalletId()) ? firstLocked : secondLocked;
            Wallet targetWallet = firstLocked.getId().equals(request.targetWalletId()) ? firstLocked : secondLocked;

            if (!sourceWallet.getUserId().equals(userId)) {
                throw new WalletAccessDeniedException(sourceWallet.getId());
            }

            sourceWallet.requireActive();
            targetWallet.requireActive();

            if (!sourceWallet.getCurrency().equals(targetWallet.getCurrency())) {
                throw new InvalidTransferException(
                        "Currency mismatch between source wallet (" + sourceWallet.getCurrency()
                                + ") and target wallet (" + targetWallet.getCurrency() + ")"
                );
            }

            Currency currency = MoneyValidator.validateCurrency(sourceWallet.getCurrency());
            BigDecimal amount = MoneyValidator.validateAndNormalizeAmount(request.amount(), currency);

            sourceWallet.debit(amount);
            targetWallet.credit(amount);
            walletRepository.save(sourceWallet);
            walletRepository.save(targetWallet);

            UUID transactionId = UUID.randomUUID();
            LedgerTransaction tx = new LedgerTransaction(
                    transactionId,
                    TransactionType.TRANSFER,
                    sourceWallet.getId(),
                    targetWallet.getId(),
                    amount,
                    sourceWallet.getCurrency(),
                    description,
                    idempotencyKey,
                    requestHash,
                    userId,
                    correlationId
            );
            transactionRepository.saveAndFlush(tx);

            List<LedgerEntry> entries = DoubleEntryFactory.forTransfer(
                    transactionId, sourceWallet.getId(), targetWallet.getId(), amount, sourceWallet.getCurrency()
            );
            entryRepository.saveAll(entries);

            persistOutboxEvent(
                    tx,
                    TransactionEventType.TRANSFER_COMPLETED,
                    sourceWallet.getUserId(),
                    targetWallet.getUserId(),
                    sourceWallet.getId().toString()
            );
            return TransactionResponse.from(tx);
        });
    }

    private TransactionResult executeIdempotent(
            UUID userId,
            String idempotencyKey,
            String requestHash,
            java.util.function.Supplier<TransactionResponse> operation) {
        Optional<TransactionResult> existing = findExistingIdempotentResult(userId, idempotencyKey, requestHash);
        if (existing.isPresent()) {
            return existing.get();
        }

        try {
            TransactionResponse created = transactionTemplate.execute(status -> operation.get());
            return new TransactionResult(created, false);
        } catch (DataIntegrityViolationException ex) {
            return findExistingIdempotentResult(userId, idempotencyKey, requestHash)
                    .orElseThrow(() -> ex);
        }
    }

    private Optional<TransactionResult> findExistingIdempotentResult(
            UUID userId,
            String idempotencyKey,
            String requestHash) {
        return transactionRepository.findByInitiatedByUserIdAndIdempotencyKey(userId, idempotencyKey)
                .map(tx -> {
                    if (!tx.getRequestHash().equals(requestHash)) {
                        throw new IdempotencyConflictException(
                                "Idempotency-Key was already used with different request parameters"
                        );
                    }
                    return new TransactionResult(TransactionResponse.from(tx), true);
                });
    }

    private Wallet lockOwnedWallet(UUID userId, UUID walletId) {
        Wallet wallet = walletRepository.findByIdForUpdate(walletId)
                .orElseThrow(() -> new WalletNotFoundException(walletId));
        if (!wallet.getUserId().equals(userId)) {
            throw new WalletAccessDeniedException(walletId);
        }
        return wallet;
    }

    private void persistOutboxEvent(
            LedgerTransaction tx,
            TransactionEventType eventType,
            UUID sourceUserId,
            UUID targetUserId,
            String partitionKey) {
        UUID eventId = UUID.randomUUID();
        TransactionEvent event = new TransactionEvent(
                eventId,
                eventType,
                tx.getCreatedAt(),
                tx.getId(),
                tx.getTransactionType().name(),
                tx.getSourceWalletId(),
                tx.getTargetWalletId(),
                sourceUserId,
                targetUserId,
                tx.getAmount(),
                tx.getCurrency(),
                tx.getDescription(),
                tx.getIdempotencyKey(),
                tx.getCorrelationId()
        );
        String payload = jsonMapper.writeValueAsString(event);
        OutboxEvent outboxEvent = new OutboxEvent(
                eventId,
                AGGREGATE_TYPE,
                tx.getId(),
                eventType.name(),
                walletTransactionsTopic,
                partitionKey,
                payload
        );
        outboxEventRepository.save(outboxEvent);
    }

    private static String validateIdempotencyKey(String rawKey) {
        if (rawKey == null || rawKey.isBlank()) {
            throw new MissingIdempotencyKeyException();
        }
        String trimmed = rawKey.trim();
        if (trimmed.length() > MAX_IDEMPOTENCY_KEY_LENGTH) {
            throw new IllegalArgumentException("Idempotency-Key must not exceed 128 characters");
        }
        return trimmed;
    }

    private static String normalizeDescription(String description) {
        if (description == null || description.isBlank()) {
            return null;
        }
        return description.trim();
    }

    private static String hashRequest(
            String operation,
            UUID userId,
            UUID sourceWalletId,
            UUID targetWalletId,
            BigDecimal amount,
            String description) {
        String canonical = String.join("|",
                operation,
                String.valueOf(userId),
                String.valueOf(sourceWalletId),
                String.valueOf(targetWalletId),
                amount != null ? amount.stripTrailingZeros().toPlainString() : "null",
                description != null ? description : ""
        );
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hashBytes = digest.digest(canonical.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hashBytes);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 algorithm unavailable", ex);
        }
    }
}
