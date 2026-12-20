package com.ledgerflux.wallet.domain;

import java.time.Instant;
import java.time.ZoneOffset;
import java.time.ZonedDateTime;

/**
 * Pure UTC recurrence calculator for recurring payment schedules.
 * Computing occurrence N from the original startAt anchor preserves month-end dates
 * (e.g. Jan 31 -> Feb 28/29 -> Mar 31) without day-of-month drift.
 */
public final class RecurrenceCalculator {

    private RecurrenceCalculator() {
    }

    /**
     * Computes the scheduled execution instant for a 1-based occurrence index.
     *
     * @param startAt         the first occurrence instant (occurrenceNumber = 1)
     * @param frequency       DAILY, WEEKLY, or MONTHLY
     * @param occurrenceIndex 1-based occurrence number (must be >= 1)
     * @return the UTC Instant for that occurrence
     */
    public static Instant occurrenceAt(Instant startAt, RecurringFrequency frequency, int occurrenceIndex) {
        if (startAt == null) {
            throw new IllegalArgumentException("startAt must not be null");
        }
        if (frequency == null) {
            throw new IllegalArgumentException("frequency must not be null");
        }
        if (occurrenceIndex < 1) {
            throw new IllegalArgumentException("occurrenceIndex must be >= 1");
        }
        long offset = occurrenceIndex - 1L;
        ZonedDateTime anchor = startAt.atZone(ZoneOffset.UTC);
        ZonedDateTime target = switch (frequency) {
            case DAILY -> anchor.plusDays(offset);
            case WEEKLY -> anchor.plusWeeks(offset);
            case MONTHLY -> anchor.plusMonths(offset);
        };
        return target.toInstant();
    }
}
