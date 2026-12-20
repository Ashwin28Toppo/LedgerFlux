package com.ledgerflux.wallet.exception;

import java.math.BigDecimal;
import java.util.UUID;

public class InsufficientFundsException extends RuntimeException {

    public InsufficientFundsException(UUID walletId, BigDecimal available, BigDecimal requested) {
        super("Insufficient funds in wallet " + walletId + ": available=" + available + ", requested=" + requested);
    }
}
