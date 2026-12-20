package com.ledgerflux.transaction.config;

import jakarta.validation.constraints.NotBlank;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

@Validated
@ConfigurationProperties(prefix = "ledgerflux.jwt")
public record JwtProperties(
        @NotBlank(message = "JWT secret must be configured")
        String secret,

        @NotBlank(message = "JWT issuer must be configured")
        String issuer
) {
}
