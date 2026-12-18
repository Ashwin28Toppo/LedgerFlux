package com.ledgerflux.gateway.config;

import com.ledgerflux.common.security.JwtSecuritySupport;
import com.ledgerflux.common.web.CorrelationHeaders;
import com.nimbusds.jose.jwk.source.ImmutableSecret;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.security.oauth2.jwt.ReactiveJwtDecoder;
import org.springframework.security.test.web.reactive.server.SecurityMockServerConfigurers;
import org.springframework.test.web.reactive.server.WebTestClient;
import reactor.test.StepVerifier;

import java.time.Instant;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.MOCK,
        properties = {
                "ledgerflux.jwt.secret=ledgerflux-test-jwt-secret-key-at-least-32-bytes",
                "ledgerflux.jwt.issuer=https://auth.ledgerflux.local"
        }
)
class GatewaySecurityTest {

    private static final String SECRET = "ledgerflux-test-jwt-secret-key-at-least-32-bytes";
    private static final String ISSUER = JwtSecuritySupport.DEFAULT_ISSUER;

    @Autowired
    private ApplicationContext context;

    @Autowired
    private ReactiveJwtDecoder reactiveJwtDecoder;

    private WebTestClient webTestClient;
    private JwtEncoder jwtEncoder;

    @BeforeEach
    void setUp() {
        webTestClient = WebTestClient.bindToApplicationContext(context)
                .apply(SecurityMockServerConfigurers.springSecurity())
                .configureClient()
                .build();
        jwtEncoder = new NimbusJwtEncoder(new ImmutableSecret<>(JwtSecuritySupport.hmacSha256Key(SECRET)));
    }

    @Test
    void protectedRoutesRejectMissingJwtWithJson401AndCorrelationId() {
        for (String path : new String[]{
                "/api/v1/users/me",
                "/api/v1/wallets",
                "/api/v1/transfers",
                "/api/v1/transactions"
        }) {
            webTestClient.get()
                    .uri(path)
                    .header(CorrelationHeaders.CORRELATION_ID, "gateway-corr-1")
                    .exchange()
                    .expectStatus().isUnauthorized()
                    .expectHeader().contentTypeCompatibleWith(MediaType.APPLICATION_JSON)
                    .expectHeader().valueEquals(CorrelationHeaders.CORRELATION_ID, "gateway-corr-1")
                    .expectBody()
                    .jsonPath("$.status").isEqualTo(401)
                    .jsonPath("$.error").isEqualTo("UNAUTHORIZED")
                    .jsonPath("$.path").isEqualTo(path)
                    .jsonPath("$.correlationId").isEqualTo("gateway-corr-1");
        }
    }

    @Test
    void invalidCorrelationIdIsReplacedEvenOnSecurityRejection() {
        String malicious = "bad header value!";
        webTestClient.get()
                .uri("/api/v1/wallets")
                .header(CorrelationHeaders.CORRELATION_ID, malicious)
                .exchange()
                .expectStatus().isUnauthorized()
                .expectHeader().value(CorrelationHeaders.CORRELATION_ID, val -> {
                    assertNotEquals(malicious, val);
                    assertTrue(JwtSecuritySupport.isValidUuid(val));
                });
    }

    @Test
    void invalidJwtIsRejectedWith401() {
        webTestClient.get()
                .uri("/api/v1/wallets")
                .header("Authorization", "Bearer not.a.valid.jwt")
                .exchange()
                .expectStatus().isUnauthorized()
                .expectBody()
                .jsonPath("$.error").isEqualTo("UNAUTHORIZED");
    }

    @Test
    void publicRoutesAreNotBlockedBySecurity() {
        webTestClient.get()
                .uri("/actuator/health")
                .exchange()
                .expectStatus().isOk();

        webTestClient.get()
                .uri("/webjars/swagger-ui/index.html")
                .exchange()
                .expectStatus().value(code -> assertNotEquals(HttpStatus.UNAUTHORIZED.value(), code));

        webTestClient.post()
                .uri("/api/v1/auth/login")
                .exchange()
                .expectStatus().value(code -> assertNotEquals(HttpStatus.UNAUTHORIZED.value(), code));
    }

    @Test
    void reactiveJwtDecoderValidatesIssuerSubjectExpirationAndEmail() {
        Instant now = Instant.now();
        String validToken = encode(JwtClaimsSet.builder()
                .issuer(ISSUER)
                .subject(UUID.randomUUID().toString())
                .issuedAt(now)
                .expiresAt(now.plusSeconds(300))
                .claim(JwtSecuritySupport.CLAIM_EMAIL, "alice@example.com")
                .build());

        StepVerifier.create(reactiveJwtDecoder.decode(validToken))
                .expectNextMatches(jwt -> jwt.getSubject() != null && !jwt.getSubject().isBlank())
                .verifyComplete();

        String wrongIssuer = encode(JwtClaimsSet.builder()
                .issuer("evil-issuer")
                .subject(UUID.randomUUID().toString())
                .issuedAt(now)
                .expiresAt(now.plusSeconds(300))
                .claim(JwtSecuritySupport.CLAIM_EMAIL, "alice@example.com")
                .build());
        StepVerifier.create(reactiveJwtDecoder.decode(wrongIssuer)).expectError().verify();

        String badSub = encode(JwtClaimsSet.builder()
                .issuer(ISSUER)
                .subject("not-a-uuid")
                .issuedAt(now)
                .expiresAt(now.plusSeconds(300))
                .claim(JwtSecuritySupport.CLAIM_EMAIL, "alice@example.com")
                .build());
        StepVerifier.create(reactiveJwtDecoder.decode(badSub)).expectError().verify();

        String missingExp = encode(JwtClaimsSet.builder()
                .issuer(ISSUER)
                .subject(UUID.randomUUID().toString())
                .issuedAt(now)
                .claim(JwtSecuritySupport.CLAIM_EMAIL, "alice@example.com")
                .build());
        StepVerifier.create(reactiveJwtDecoder.decode(missingExp)).expectError().verify();

        String missingEmail = encode(JwtClaimsSet.builder()
                .issuer(ISSUER)
                .subject(UUID.randomUUID().toString())
                .issuedAt(now)
                .expiresAt(now.plusSeconds(300))
                .build());
        StepVerifier.create(reactiveJwtDecoder.decode(missingEmail)).expectError().verify();

        Jwt direct = reactiveJwtDecoder.decode(validToken).block();
        assertFalse(direct.getSubject().isBlank());
    }

    private String encode(JwtClaimsSet claims) {
        return jwtEncoder.encode(
                JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)
        ).getTokenValue();
    }
}
