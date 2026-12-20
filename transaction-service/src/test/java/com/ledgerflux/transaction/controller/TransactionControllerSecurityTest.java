package com.ledgerflux.transaction.controller;

import com.ledgerflux.common.event.TransactionEventType;
import com.ledgerflux.common.security.JwtSecuritySupport;
import com.ledgerflux.common.web.CorrelationHeaders;
import com.ledgerflux.transaction.config.JwtConfig;
import com.ledgerflux.transaction.config.SecurityConfig;
import com.ledgerflux.transaction.dto.PagedTransactionResponse;
import com.ledgerflux.transaction.dto.TransactionHistoryResponse;
import com.ledgerflux.transaction.exception.GlobalExceptionHandler;
import com.ledgerflux.transaction.exception.TransactionAccessDeniedException;
import com.ledgerflux.transaction.exception.TransactionNotFoundException;
import com.ledgerflux.transaction.security.JsonAccessDeniedHandler;
import com.ledgerflux.transaction.security.JsonAuthenticationEntryPoint;
import com.ledgerflux.transaction.service.TransactionHistoryService;
import com.nimbusds.jose.jwk.source.ImmutableSecret;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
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
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = TransactionController.class)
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
class TransactionControllerSecurityTest {

    private static final String TEST_SECRET = "ledgerflux-test-jwt-secret-key-at-least-32-bytes";

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private TransactionHistoryService transactionHistoryService;

    @Test
    void rejectsUnauthenticatedAndTamperedTokensWithJson401() throws Exception {
        mockMvc.perform(get("/api/v1/transactions")
                        .header(CorrelationHeaders.CORRELATION_ID, "corr-tx-unauth"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.error").value("UNAUTHORIZED"))
                .andExpect(jsonPath("$.correlationId").value("corr-tx-unauth"));

        mockMvc.perform(get("/api/v1/transactions")
                        .header("Authorization", "Bearer tampered.jwt.token"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("UNAUTHORIZED"));
    }

    @Test
    void listsAndGetsTransactionsForAuthorizedUser() throws Exception {
        UUID userId = UUID.randomUUID();
        UUID txId = UUID.randomUUID();
        UUID eventId = UUID.randomUUID();
        UUID walletId = UUID.randomUUID();
        String token = signToken(userId);
        Instant now = Instant.now();

        TransactionHistoryResponse item = new TransactionHistoryResponse(
                txId,
                eventId,
                TransactionEventType.DEPOSIT_COMPLETED,
                "DEPOSIT",
                "COMPLETED",
                null,
                walletId,
                null,
                userId,
                new BigDecimal("150.0000"),
                "INR",
                "Topup",
                "corr-1",
                now,
                now
        );
        PagedTransactionResponse page = new PagedTransactionResponse(List.of(item), 0, 20, 1, 1, true, true);

        when(transactionHistoryService.listTransactions(eq(userId), any(), any())).thenReturn(page);
        when(transactionHistoryService.getTransaction(userId, txId)).thenReturn(item);

        mockMvc.perform(get("/api/v1/transactions")
                        .header("Authorization", "Bearer " + token)
                        .param("type", "DEPOSIT")
                        .param("currency", "INR"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].transactionId").value(txId.toString()))
                .andExpect(jsonPath("$.totalElements").value(1));

        mockMvc.perform(get("/api/v1/transactions/" + txId)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.transactionId").value(txId.toString()))
                .andExpect(jsonPath("$.eventId").value(eventId.toString()));
    }

    @Test
    void returns403And404ForUnauthorizedOrMissingTransactions() throws Exception {
        UUID userId = UUID.randomUUID();
        UUID forbiddenTxId = UUID.randomUUID();
        UUID missingTxId = UUID.randomUUID();
        String token = signToken(userId);

        when(transactionHistoryService.getTransaction(userId, forbiddenTxId))
                .thenThrow(new TransactionAccessDeniedException(forbiddenTxId));
        when(transactionHistoryService.getTransaction(userId, missingTxId))
                .thenThrow(new TransactionNotFoundException(missingTxId));

        mockMvc.perform(get("/api/v1/transactions/" + forbiddenTxId)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("TRANSACTION_ACCESS_DENIED"));

        mockMvc.perform(get("/api/v1/transactions/" + missingTxId)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error").value("TRANSACTION_NOT_FOUND"));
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
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        return encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
    }
}
