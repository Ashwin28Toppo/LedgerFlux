package com.ledgerflux.wallet.exception;

import com.ledgerflux.wallet.domain.WalletStatus;

import java.util.UUID;

public class WalletInactiveException extends RuntimeException {

    public WalletInactiveException(UUID walletId, WalletStatus status) {
        super("Wallet " + walletId + " is not active (status=" + status + ")");
    }
}
