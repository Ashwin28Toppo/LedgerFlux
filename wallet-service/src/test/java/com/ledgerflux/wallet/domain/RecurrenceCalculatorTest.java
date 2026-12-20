package com.ledgerflux.wallet.domain;

import org.junit.jupiter.api.Test;

import java.time.Instant;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class RecurrenceCalculatorTest {

    @Test
    void computesDailyWeeklyAndMonthlyOccurrencesInUtc() {
        Instant start = Instant.parse("2027-01-15T10:30:00Z");

        assertEquals(start, RecurrenceCalculator.occurrenceAt(start, RecurringFrequency.DAILY, 1));
        assertEquals(Instant.parse("2027-01-16T10:30:00Z"),
                RecurrenceCalculator.occurrenceAt(start, RecurringFrequency.DAILY, 2));

        assertEquals(Instant.parse("2027-01-22T10:30:00Z"),
                RecurrenceCalculator.occurrenceAt(start, RecurringFrequency.WEEKLY, 2));
        assertEquals(Instant.parse("2027-02-15T10:30:00Z"),
                RecurrenceCalculator.occurrenceAt(start, RecurringFrequency.MONTHLY, 2));
    }

    @Test
    void preservesMonthEndAnchorAcrossShorterMonthsAndLeapYears() {
        Instant jan31NonLeap = Instant.parse("2027-01-31T09:00:00Z");
        assertEquals(Instant.parse("2027-02-28T09:00:00Z"),
                RecurrenceCalculator.occurrenceAt(jan31NonLeap, RecurringFrequency.MONTHLY, 2));
        assertEquals(Instant.parse("2027-03-31T09:00:00Z"),
                RecurrenceCalculator.occurrenceAt(jan31NonLeap, RecurringFrequency.MONTHLY, 3));
        assertEquals(Instant.parse("2027-04-30T09:00:00Z"),
                RecurrenceCalculator.occurrenceAt(jan31NonLeap, RecurringFrequency.MONTHLY, 4));

        Instant jan31Leap = Instant.parse("2028-01-31T09:00:00Z");
        assertEquals(Instant.parse("2028-02-29T09:00:00Z"),
                RecurrenceCalculator.occurrenceAt(jan31Leap, RecurringFrequency.MONTHLY, 2));
        assertEquals(Instant.parse("2028-03-31T09:00:00Z"),
                RecurrenceCalculator.occurrenceAt(jan31Leap, RecurringFrequency.MONTHLY, 3));
    }

    @Test
    void rejectsInvalidArguments() {
        Instant now = Instant.parse("2027-01-01T00:00:00Z");
        assertThrows(IllegalArgumentException.class,
                () -> RecurrenceCalculator.occurrenceAt(null, RecurringFrequency.DAILY, 1));
        assertThrows(IllegalArgumentException.class,
                () -> RecurrenceCalculator.occurrenceAt(now, null, 1));
        assertThrows(IllegalArgumentException.class,
                () -> RecurrenceCalculator.occurrenceAt(now, RecurringFrequency.DAILY, 0));
    }
}
