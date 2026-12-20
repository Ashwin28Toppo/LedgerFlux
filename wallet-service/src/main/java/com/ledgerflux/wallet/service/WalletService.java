package com.ledgerflux.wallet.service;

import com.ledgerflux.wallet.domain.MoneyValidator;
import com.ledgerflux.wallet.domain.Wallet;
import com.ledgerflux.wallet.dto.CreateWalletRequest;
import com.ledgerflux.wallet.dto.WalletResponse;
import com.ledgerflux.wallet.exception.WalletAccessDeniedException;
import com.ledgerflux.wallet.exception.WalletAlreadyExistsException;
import com.ledgerflux.wallet.exception.WalletNotFoundException;
import com.ledgerflux.wallet.repository.WalletRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Currency;
import java.util.List;
import java.util.UUID;

@Service
public class WalletService {

    private final WalletRepository walletRepository;

    public WalletService(WalletRepository walletRepository) {
        this.walletRepository = walletRepository;
    }

    @Transactional
    public WalletResponse createWallet(UUID userId, CreateWalletRequest request) {
        Currency currency = MoneyValidator.validateCurrency(request.currency());
        String currencyCode = currency.getCurrencyCode();

        if (walletRepository.existsByUserIdAndCurrency(userId, currencyCode)) {
            throw new WalletAlreadyExistsException(currencyCode);
        }

        Wallet wallet = new Wallet(UUID.randomUUID(), userId, currencyCode);
        try {
            Wallet saved = walletRepository.saveAndFlush(wallet);
            return WalletResponse.from(saved);
        } catch (DataIntegrityViolationException ex) {
            throw new WalletAlreadyExistsException(currencyCode);
        }
    }

    @Transactional(readOnly = true)
    public List<WalletResponse> listWallets(UUID userId) {
        return walletRepository.findAllByUserIdOrderByCreatedAtAsc(userId).stream()
                .map(WalletResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public WalletResponse getWallet(UUID userId, UUID walletId) {
        Wallet wallet = walletRepository.findById(walletId)
                .orElseThrow(() -> new WalletNotFoundException(walletId));
        if (!wallet.getUserId().equals(userId)) {
            throw new WalletAccessDeniedException(walletId);
        }
        return WalletResponse.from(wallet);
    }
}
