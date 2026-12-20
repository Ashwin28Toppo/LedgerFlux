package com.ledgerflux.wallet.domain;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class DoubleEntryFactoryTest {

    @Test
    void depositProducesBalancedClearingDebitAndWalletCredit() {
        UUID txId = UUID.randomUUID();
        UUID walletId = UUID.randomUUID();
        BigDecimal amount = new BigDecimal("250.0000");

        List<LedgerEntry> entries = DoubleEntryFactory.forDeposit(txId, walletId, amount, "INR");
        assertEquals(2, entries.size());

        LedgerEntry debit = entries.get(0);
        LedgerEntry credit = entries.get(1);
        assertEquals(LedgerEntryType.DEBIT, debit.getEntryType());
        assertEquals(LedgerAccountType.EXTERNAL_DEPOSIT_CLEARING, debit.getAccountType());
        assertNull(debit.getWalletId());
        assertEquals("EXTERNAL_DEPOSIT_CLEARING:INR", debit.getClearingAccount());

        assertEquals(LedgerEntryType.CREDIT, credit.getEntryType());
        assertEquals(LedgerAccountType.USER_WALLET, credit.getAccountType());
        assertEquals(walletId, credit.getWalletId());
        assertNull(credit.getClearingAccount());
    }

    @Test
    void withdrawalProducesBalancedWalletDebitAndClearingCredit() {
        UUID txId = UUID.randomUUID();
        UUID walletId = UUID.randomUUID();
        BigDecimal amount = new BigDecimal("75.0000");

        List<LedgerEntry> entries = DoubleEntryFactory.forWithdrawal(txId, walletId, amount, "USD");
        assertEquals(2, entries.size());
        assertEquals(LedgerEntryType.DEBIT, entries.get(0).getEntryType());
        assertEquals(walletId, entries.get(0).getWalletId());
        assertEquals(LedgerEntryType.CREDIT, entries.get(1).getEntryType());
        assertEquals("EXTERNAL_WITHDRAWAL_CLEARING:USD", entries.get(1).getClearingAccount());
    }

    @Test
    void transferProducesBalancedSourceDebitAndTargetCredit() {
        UUID txId = UUID.randomUUID();
        UUID sourceId = UUID.randomUUID();
        UUID targetId = UUID.randomUUID();
        BigDecimal amount = new BigDecimal("100.0000");

        List<LedgerEntry> entries = DoubleEntryFactory.forTransfer(txId, sourceId, targetId, amount, "EUR");
        assertEquals(2, entries.size());
        assertEquals(LedgerEntryType.DEBIT, entries.get(0).getEntryType());
        assertEquals(sourceId, entries.get(0).getWalletId());
        assertEquals(LedgerEntryType.CREDIT, entries.get(1).getEntryType());
        assertEquals(targetId, entries.get(1).getWalletId());
    }
}
