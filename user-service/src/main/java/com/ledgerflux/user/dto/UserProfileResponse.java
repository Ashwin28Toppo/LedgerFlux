package com.ledgerflux.user.dto;

import com.ledgerflux.user.domain.UserStatus;

import java.time.Instant;
import java.util.UUID;

public record UserProfileResponse(
        UUID userId,
        String email,
        String fullName,
        UserStatus status,
        Instant createdAt,
        Instant updatedAt
) {
}
