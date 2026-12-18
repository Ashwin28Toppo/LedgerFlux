package com.ledgerflux.common.security;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

/**
 * Shared JWT constants, subject validation, and HS256 secret-key derivation utility.
 */
public final class JwtSecuritySupport {

    public static final String DEFAULT_ISSUER = "https://auth.ledgerflux.local";
    public static final String CLAIM_EMAIL = "email";
    public static final String HMAC_ALGORITHM = "HmacSHA256";
    private static final int MIN_SECRET_BYTES = 32;

    private JwtSecuritySupport() {
    }

    public static SecretKey hmacSha256Key(String secret) {
        if (secret == null || secret.isBlank()) {
            throw new IllegalStateException("JWT secret must not be blank");
        }
        byte[] keyBytes = secret.getBytes(StandardCharsets.UTF_8);
        if (keyBytes.length < MIN_SECRET_BYTES) {
            throw new IllegalStateException(
                    "JWT secret must be at least " + MIN_SECRET_BYTES + " UTF-8 bytes for HS256"
            );
        }
        return new SecretKeySpec(keyBytes, HMAC_ALGORITHM);
    }

    public static boolean isValidUuid(String value) {
        if (value == null || value.isBlank()) {
            return false;
        }
        try {
            UUID.fromString(value);
            return true;
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }
}
