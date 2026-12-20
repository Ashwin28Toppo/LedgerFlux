package com.ledgerflux.wallet.domain;

import com.ledgerflux.wallet.exception.InvalidCurrencyException;
import com.ledgerflux.wallet.exception.InvalidMonetaryAmountException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Currency;
import java.util.Locale;

/**
 * Validates ISO-4217 currency codes and enforces currency-specific BigDecimal precision
 * without silent rounding, normalizing to NUMERIC(19,4) scale.
 */
public final class MoneyValidator {

    public static final int STORAGE_SCALE = 4;
    private static final int MAX_INTEGER_DIGITS = 15;
    private static final BigDecimal ZERO_STORAGE = BigDecimal.ZERO.setScale(STORAGE_SCALE, RoundingMode.UNNECESSARY);

    private MoneyValidator() {
    }

    public static BigDecimal zero() {
        return ZERO_STORAGE;
    }

    public static Currency validateCurrency(String rawCurrency) {
        if (rawCurrency == null || rawCurrency.isBlank()) {
            throw new InvalidCurrencyException("Currency must not be blank");
        }
        String normalized = rawCurrency.trim().toUpperCase(Locale.ROOT);
        if (normalized.length() != 3) {
            throw new InvalidCurrencyException("Currency must be a 3-letter ISO-4217 code: " + rawCurrency);
        }
        final Currency currency;
        try {
            currency = Currency.getInstance(normalized);
        } catch (IllegalArgumentException ex) {
            throw new InvalidCurrencyException("Unsupported ISO-4217 currency: " + normalized);
        }
        if (currency.getDefaultFractionDigits() < 0) {
            throw new InvalidCurrencyException("Non-transactional ISO-4217 currency is not supported: " + normalized);
        }
        return currency;
    }

    public static BigDecimal validateAndNormalizeAmount(BigDecimal amount, Currency currency) {
        if (amount == null) {
            throw new InvalidMonetaryAmountException("Amount must not be null");
        }
        if (amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new InvalidMonetaryAmountException("Amount must be greater than zero");
        }

        BigDecimal stripped = amount.stripTrailingZeros();
        int effectiveScale = Math.max(0, stripped.scale());
        int allowedFractionDigits = currency.getDefaultFractionDigits();

        if (effectiveScale > allowedFractionDigits) {
            throw new InvalidMonetaryAmountException(
                    "Amount precision " + effectiveScale + " exceeds maximum " + allowedFractionDigits
                            + " decimal places for currency " + currency.getCurrencyCode()
            );
        }

        int integerDigits = stripped.precision() - stripped.scale();
        if (integerDigits > MAX_INTEGER_DIGITS) {
            throw new InvalidMonetaryAmountException("Amount exceeds maximum supported magnitude");
        }

        return amount.setScale(STORAGE_SCALE, RoundingMode.UNNECESSARY);
    }
}
