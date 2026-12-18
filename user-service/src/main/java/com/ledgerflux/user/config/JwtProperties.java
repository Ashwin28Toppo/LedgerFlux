package com.ledgerflux.user.config;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

@Validated
@ConfigurationProperties(prefix = "ledgerflux.jwt")
public record JwtProperties(
        @NotBlank(message = "JWT secret must be configured")
        String secret,

        @NotBlank(message = "JWT issuer must be configured")
        String issuer,

        @Positive(message = "JWT expirationSeconds must be positive")
        long expirationSeconds
) {
}
