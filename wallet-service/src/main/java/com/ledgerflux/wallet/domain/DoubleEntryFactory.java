package com.ledgerflux.wallet.domain;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

/**
 * Constructs balanced double-entry ledger legs and enforces that total debits equal total credits.
 */
public final class DoubleEntryFactory {

    private DoubleEntryFactory() {
    }

    public static List<LedgerEntry> forDeposit(UUID transactionId, UUID targetWalletId, BigDecimal amount, String currency) {
        List<LedgerEntry> entries = List.of(
                LedgerEntry.clearingEntry(
                        transactionId,
                        LedgerAccountType.EXTERNAL_DEPOSIT_CLEARING,
                        LedgerEntryType.DEBIT,
                        amount,
                        currency
                ),
                LedgerEntry.walletEntry(
                        transactionId,
                        targetWalletId,
                        LedgerEntryType.CREDIT,
                        amount,
                        currency
                )
        );
        verifyBalanced(entries);
        return entries;
    }

    public static List<LedgerEntry> forWithdrawal(UUID transactionId, UUID sourceWalletId, BigDecimal amount, String currency) {
        List<LedgerEntry> entries = List.of(
                LedgerEntry.walletEntry(
                        transactionId,
                        sourceWalletId,
                        LedgerEntryType.DEBIT,
                        amount,
                        currency
                ),
                LedgerEntry.clearingEntry(
                        transactionId,
                        LedgerAccountType.EXTERNAL_WITHDRAWAL_CLEARING,
                        LedgerEntryType.CREDIT,
                        amount,
                        currency
                )
        );
        verifyBalanced(entries);
        return entries;
    }

    public static List<LedgerEntry> forTransfer(
            UUID transactionId,
            UUID sourceWalletId,
            UUID targetWalletId,
            BigDecimal amount,
            String currency) {
        List<LedgerEntry> entries = List.of(
                LedgerEntry.walletEntry(
                        transactionId,
                        sourceWalletId,
                        LedgerEntryType.DEBIT,
                        amount,
                        currency
                ),
                LedgerEntry.walletEntry(
                        transactionId,
                        targetWalletId,
                        LedgerEntryType.CREDIT,
                        amount,
                        currency
                )
        );
        verifyBalanced(entries);
        return entries;
    }

    public static void verifyBalanced(List<LedgerEntry> entries) {
        BigDecimal totalDebits = BigDecimal.ZERO;
        BigDecimal totalCredits = BigDecimal.ZERO;
        for (LedgerEntry entry : entries) {
            if (entry.getEntryType() == LedgerEntryType.DEBIT) {
                totalDebits = totalDebits.add(entry.getAmount());
            } else {
                totalCredits = totalCredits.add(entry.getAmount());
            }
        }
        if (totalDebits.compareTo(totalCredits) != 0) {
            throw new IllegalStateException(
                    "Unbalanced double-entry ledger: debits=" + totalDebits + ", credits=" + totalCredits
            );
        }
    }
}
