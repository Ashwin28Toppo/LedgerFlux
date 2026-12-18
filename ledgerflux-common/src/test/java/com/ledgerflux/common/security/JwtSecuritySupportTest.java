package com.ledgerflux.common.security;

import org.junit.jupiter.api.Test;

import javax.crypto.SecretKey;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class JwtSecuritySupportTest {

    @Test
    void hmacSha256KeyAccepts32ByteSecret() {
        SecretKey key = JwtSecuritySupport.hmacSha256Key("12345678901234567890123456789012");
        assertEquals(JwtSecuritySupport.HMAC_ALGORITHM, key.getAlgorithm());
    }

    @Test
    void hmacSha256KeyRejectsNullBlankAndShortSecrets() {
        assertThrows(IllegalStateException.class, () -> JwtSecuritySupport.hmacSha256Key(null));
        assertThrows(IllegalStateException.class, () -> JwtSecuritySupport.hmacSha256Key(" "));
        assertThrows(IllegalStateException.class, () -> JwtSecuritySupport.hmacSha256Key("too-short"));
        // 31 UTF-8 bytes: 15 ASCII chars + 8 two-byte chars = 31 bytes
        assertThrows(IllegalStateException.class, () -> JwtSecuritySupport.hmacSha256Key("123456789012345\u00e9\u00e9\u00e9\u00e9\u00e9\u00e9\u00e9\u00e9"));
    }

    @Test
    void isValidUuidValidatesProperly() {
        assertTrue(JwtSecuritySupport.isValidUuid(UUID.randomUUID().toString()));
        assertFalse(JwtSecuritySupport.isValidUuid(null));
        assertFalse(JwtSecuritySupport.isValidUuid(" "));
        assertFalse(JwtSecuritySupport.isValidUuid("not-a-uuid"));
    }
}
