package com.ledgerflux.wallet.exception;

import java.util.UUID;

public class WalletAccessDeniedException extends RuntimeException {

    public WalletAccessDeniedException(UUID walletId) {
        super("Access denied for wallet: " + walletId);
    }
}
