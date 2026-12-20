package com.ledgerflux.wallet.domain;

import com.ledgerflux.wallet.exception.InvalidCurrencyException;
import com.ledgerflux.wallet.exception.InvalidMonetaryAmountException;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.Currency;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class MoneyValidatorTest {

    @Test
    void validatesCurrencySpecificDecimalPrecision() {
        Currency inr = MoneyValidator.validateCurrency("inr");
        assertEquals("INR", inr.getCurrencyCode());
        assertEquals(new BigDecimal("125.5000"), MoneyValidator.validateAndNormalizeAmount(new BigDecimal("125.50"), inr));
        assertEquals(new BigDecimal("125.5000"), MoneyValidator.validateAndNormalizeAmount(new BigDecimal("125.5000"), inr));
        assertThrows(InvalidMonetaryAmountException.class,
                () -> MoneyValidator.validateAndNormalizeAmount(new BigDecimal("125.555"), inr));

        Currency jpy = MoneyValidator.validateCurrency("JPY");
        assertEquals(new BigDecimal("1000.0000"), MoneyValidator.validateAndNormalizeAmount(new BigDecimal("1000"), jpy));
        assertThrows(InvalidMonetaryAmountException.class,
                () -> MoneyValidator.validateAndNormalizeAmount(new BigDecimal("1000.5"), jpy));

        Currency bhd = MoneyValidator.validateCurrency("BHD");
        assertEquals(new BigDecimal("10.1250"), MoneyValidator.validateAndNormalizeAmount(new BigDecimal("10.125"), bhd));
        assertThrows(InvalidMonetaryAmountException.class,
                () -> MoneyValidator.validateAndNormalizeAmount(new BigDecimal("10.1254"), bhd));
    }

    @Test
    void rejectsZeroNegativeAndInvalidCurrencies() {
        Currency usd = MoneyValidator.validateCurrency("USD");
        assertThrows(InvalidMonetaryAmountException.class,
                () -> MoneyValidator.validateAndNormalizeAmount(BigDecimal.ZERO, usd));
        assertThrows(InvalidMonetaryAmountException.class,
                () -> MoneyValidator.validateAndNormalizeAmount(new BigDecimal("-5.00"), usd));
        assertThrows(InvalidCurrencyException.class, () -> MoneyValidator.validateCurrency("INVALID"));
        assertThrows(InvalidCurrencyException.class, () -> MoneyValidator.validateCurrency("XXX"));
    }
}
