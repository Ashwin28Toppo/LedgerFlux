package com.ledgerflux.user.security;

import com.ledgerflux.common.security.JwtSecuritySupport;
import com.ledgerflux.user.config.JwtConfig;
import com.ledgerflux.user.config.JwtProperties;
import com.ledgerflux.user.domain.User;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwtException;

import javax.crypto.SecretKey;
import java.time.Instant;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class JwtTokenServiceTest {

    private static final String SECRET = "ledgerflux-test-jwt-secret-key-at-least-32-bytes";
    private static final String ISSUER = JwtSecuritySupport.DEFAULT_ISSUER;

    private final JwtConfig config = new JwtConfig();
    private final JwtProperties props = new JwtProperties(SECRET, ISSUER, 3600);
    private final SecretKey key = config.jwtSecretKey(props);
    private final JwtEncoder encoder = config.jwtEncoder(key);
    private final JwtDecoder decoder = config.jwtDecoder(key, props);
    private final JwtTokenService tokenService = new JwtTokenService(encoder, props);

    @Test
    void generatesValidJwtReadableByDecoder() {
        UUID userId = UUID.randomUUID();
        User user = new User(userId, "Alice@Example.com", "hashed", "Alice");

        String token = tokenService.generateToken(user);
        Jwt decoded = decoder.decode(token);

        assertEquals(ISSUER, decoded.getIssuer().toString());
        assertEquals(userId.toString(), decoded.getSubject());
        assertEquals("alice@example.com", decoded.getClaimAsString(JwtSecuritySupport.CLAIM_EMAIL));
        assertEquals(3600L, decoded.getExpiresAt().getEpochSecond() - decoded.getIssuedAt().getEpochSecond());
    }

    @Test
    void rejectsJwtSignedWithDifferentSecret() {
        UUID userId = UUID.randomUUID();
        String token = tokenService.generateToken(new User(userId, "bob@example.com", "hashed", "Bob"));

        JwtDecoder wrongDecoder = config.jwtDecoder(
                JwtSecuritySupport.hmacSha256Key("another-completely-different-secret-32-bytes"),
                props
        );
        assertThrows(JwtException.class, () -> wrongDecoder.decode(token));
    }

    @Test
    void rejectsExpiredJwt() {
        Instant past = Instant.now().minusSeconds(600);
        String expiredToken = encodeRaw(
                JwtClaimsSet.builder()
                        .issuer(ISSUER)
                        .subject(UUID.randomUUID().toString())
                        .issuedAt(past.minusSeconds(3600))
                        .expiresAt(past)
                        .claim(JwtSecuritySupport.CLAIM_EMAIL, "alice@example.com")
                        .build()
        );

        assertThrows(JwtException.class, () -> decoder.decode(expiredToken));
    }

    @Test
    void rejectsWrongIssuer() {
        Instant now = Instant.now();
        String wrongIssuerToken = encodeRaw(
                JwtClaimsSet.builder()
                        .issuer("untrusted-issuer")
                        .subject(UUID.randomUUID().toString())
                        .issuedAt(now)
                        .expiresAt(now.plusSeconds(300))
                        .claim(JwtSecuritySupport.CLAIM_EMAIL, "alice@example.com")
                        .build()
        );

        assertThrows(JwtException.class, () -> decoder.decode(wrongIssuerToken));
    }

    @Test
    void rejectsMissingExpirationClaim() {
        Instant now = Instant.now();
        String noExpToken = encodeRaw(
                JwtClaimsSet.builder()
                        .issuer(ISSUER)
                        .subject(UUID.randomUUID().toString())
                        .issuedAt(now)
                        .claim(JwtSecuritySupport.CLAIM_EMAIL, "alice@example.com")
                        .build()
        );

        assertThrows(JwtException.class, () -> decoder.decode(noExpToken));
    }

    @Test
    void rejectsNonUuidSubject() {
        Instant now = Instant.now();
        String badSubToken = encodeRaw(
                JwtClaimsSet.builder()
                        .issuer(ISSUER)
                        .subject("not-a-uuid")
                        .issuedAt(now)
                        .expiresAt(now.plusSeconds(300))
                        .claim(JwtSecuritySupport.CLAIM_EMAIL, "alice@example.com")
                        .build()
        );

        assertThrows(JwtException.class, () -> decoder.decode(badSubToken));
    }

    @Test
    void rejectsMissingEmailClaim() {
        Instant now = Instant.now();
        String noEmailToken = encodeRaw(
                JwtClaimsSet.builder()
                        .issuer(ISSUER)
                        .subject(UUID.randomUUID().toString())
                        .issuedAt(now)
                        .expiresAt(now.plusSeconds(300))
                        .build()
        );

        assertThrows(JwtException.class, () -> decoder.decode(noEmailToken));
    }

    private String encodeRaw(JwtClaimsSet claims) {
        return encoder.encode(
                JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)
        ).getTokenValue();
    }
}
