package com.ledgerflux.wallet.controller;

import com.ledgerflux.common.security.JwtSecuritySupport;
import com.ledgerflux.common.web.CorrelationHeaders;
import com.ledgerflux.wallet.config.JwtConfig;
import com.ledgerflux.wallet.config.SecurityConfig;
import com.ledgerflux.wallet.domain.TransactionStatus;
import com.ledgerflux.wallet.domain.TransactionType;
import com.ledgerflux.wallet.domain.WalletStatus;
import com.ledgerflux.wallet.dto.TransactionResponse;
import com.ledgerflux.wallet.dto.TransactionResult;
import com.ledgerflux.wallet.dto.WalletResponse;
import com.ledgerflux.wallet.exception.GlobalExceptionHandler;
import com.ledgerflux.wallet.exception.MissingIdempotencyKeyException;
import com.ledgerflux.wallet.exception.WalletAccessDeniedException;
import com.ledgerflux.wallet.security.JsonAccessDeniedHandler;
import com.ledgerflux.wallet.security.JsonAuthenticationEntryPoint;
import com.ledgerflux.wallet.service.FinancialTransactionService;
import com.ledgerflux.wallet.service.WalletService;
import com.nimbusds.jose.jwk.source.ImmutableSecret;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {WalletController.class, TransferController.class})
@Import({
        SecurityConfig.class,
        JwtConfig.class,
        JsonAuthenticationEntryPoint.class,
        JsonAccessDeniedHandler.class,
        GlobalExceptionHandler.class
})
@TestPropertySource(properties = {
        "ledgerflux.jwt.secret=ledgerflux-test-jwt-secret-key-at-least-32-bytes",
        "ledgerflux.jwt.issuer=https://auth.ledgerflux.local"
})
class WalletControllerSecurityTest {

    private static final String TEST_SECRET = "ledgerflux-test-jwt-secret-key-at-least-32-bytes";

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private WalletService walletService;

    @MockitoBean
    private FinancialTransactionService transactionService;

    @Test
    void rejectsUnauthenticatedAndTamperedTokensWithJson401() throws Exception {
        mockMvc.perform(get("/api/v1/wallets")
                        .header(CorrelationHeaders.CORRELATION_ID, "corr-unauth"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.error").value("UNAUTHORIZED"))
                .andExpect(jsonPath("$.correlationId").value("corr-unauth"));

        mockMvc.perform(get("/api/v1/wallets")
                        .header("Authorization", "Bearer tampered.jwt.token"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("UNAUTHORIZED"));
    }

    @Test
    void createsAndListsWalletsForAuthenticatedUser() throws Exception {
        UUID userId = UUID.randomUUID();
        UUID walletId = UUID.randomUUID();
        String token = signToken(userId);
        Instant now = Instant.now();
        WalletResponse response = new WalletResponse(
                walletId, userId, "INR", new BigDecimal("0.0000"), WalletStatus.ACTIVE, now, now
        );

        when(walletService.createWallet(eq(userId), any())).thenReturn(response);
        when(walletService.listWallets(userId)).thenReturn(List.of(response));

        mockMvc.perform(post("/api/v1/wallets")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"currency":"INR"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(walletId.toString()))
                .andExpect(jsonPath("$.currency").value("INR"));

        mockMvc.perform(get("/api/v1/wallets")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(walletId.toString()));
    }

    @Test
    void returns403ForUnauthorizedWalletAccess() throws Exception {
        UUID userId = UUID.randomUUID();
        UUID otherWalletId = UUID.randomUUID();
        String token = signToken(userId);

        when(walletService.getWallet(userId, otherWalletId))
                .thenThrow(new WalletAccessDeniedException(otherWalletId));

        mockMvc.perform(get("/api/v1/wallets/" + otherWalletId)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("WALLET_ACCESS_DENIED"));
    }

    @Test
    void setsIdempotentReplayedHeaderAndRejectsMissingIdempotencyKey() throws Exception {
        UUID userId = UUID.randomUUID();
        UUID walletId = UUID.randomUUID();
        UUID txId = UUID.randomUUID();
        String token = signToken(userId);

        TransactionResponse txResponse = new TransactionResponse(
                txId,
                TransactionType.DEPOSIT,
                TransactionStatus.COMPLETED,
                null,
                walletId,
                new BigDecimal("100.0000"),
                "INR",
                "Topup",
                "idem-1",
                Instant.now()
        );

        when(transactionService.deposit(eq(userId), eq(walletId), any(), eq("idem-1"), any()))
                .thenReturn(new TransactionResult(txResponse, true));
        when(transactionService.deposit(eq(userId), eq(walletId), any(), eq(null), any()))
                .thenThrow(new MissingIdempotencyKeyException());

        mockMvc.perform(post("/api/v1/wallets/" + walletId + "/deposit")
                        .header("Authorization", "Bearer " + token)
                        .header(CorrelationHeaders.IDEMPOTENCY_KEY, "idem-1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"amount":100.00,"description":"Topup"}
                                """))
                .andExpect(status().isOk())
                .andExpect(header().string(CorrelationHeaders.IDEMPOTENT_REPLAYED, "true"))
                .andExpect(jsonPath("$.transactionId").value(txId.toString()));

        mockMvc.perform(post("/api/v1/wallets/" + walletId + "/deposit")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"amount":100.00}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("INVALID_REQUEST"));
    }

    private static String signToken(UUID userId) {
        NimbusJwtEncoder encoder = new NimbusJwtEncoder(
                new ImmutableSecret<>(JwtSecuritySupport.hmacSha256Key(TEST_SECRET))
        );
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(JwtSecuritySupport.DEFAULT_ISSUER)
                .subject(userId.toString())
                .claim(JwtSecuritySupport.CLAIM_EMAIL, "user@example.com")
                .issuedAt(now)
                .expiresAt(now.plusSeconds(3600))
                .build();
        var header = org.springframework.security.oauth2.jwt.JwsHeader
                .with(org.springframework.security.oauth2.jose.jws.MacAlgorithm.HS256)
                .build();
        return encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
    }
}
