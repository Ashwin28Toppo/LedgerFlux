package com.ledgerflux.wallet.controller;

import com.ledgerflux.common.security.JwtSecuritySupport;
import com.ledgerflux.common.web.CorrelationHeaders;
import com.ledgerflux.wallet.config.JwtConfig;
import com.ledgerflux.wallet.config.SecurityConfig;
import com.ledgerflux.wallet.domain.RecurringFrequency;
import com.ledgerflux.wallet.domain.RecurringScheduleStatus;
import com.ledgerflux.wallet.domain.ScheduledTransferStatus;
import com.ledgerflux.wallet.dto.PagedResponse;
import com.ledgerflux.wallet.dto.RecurringScheduleResponse;
import com.ledgerflux.wallet.dto.ScheduledTransferResponse;
import com.ledgerflux.wallet.exception.GlobalExceptionHandler;
import com.ledgerflux.wallet.exception.ScheduledPaymentAccessDeniedException;
import com.ledgerflux.wallet.security.JsonAccessDeniedHandler;
import com.ledgerflux.wallet.security.JsonAuthenticationEntryPoint;
import com.ledgerflux.wallet.service.PaymentScheduleService;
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
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {
        ScheduledTransferController.class,
        RecurringPaymentController.class,
        PaymentExecutionController.class
})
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
class ScheduledPaymentSecurityTest {

    private static final String TEST_SECRET = "ledgerflux-test-jwt-secret-key-at-least-32-bytes";

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private PaymentScheduleService scheduleService;

    @Test
    void rejectsUnauthenticatedRequestsWith401() throws Exception {
        mockMvc.perform(get("/api/v1/scheduled-transfers")
                        .header(CorrelationHeaders.CORRELATION_ID, "corr-401"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("UNAUTHORIZED"))
                .andExpect(jsonPath("$.correlationId").value("corr-401"));
    }

    @Test
    void createsAndListsScheduledTransfersForAuthenticatedUser() throws Exception {
        UUID userId = UUID.randomUUID();
        UUID schedId = UUID.randomUUID();
        UUID src = UUID.randomUUID();
        UUID dst = UUID.randomUUID();
        Instant scheduledAt = Instant.now().plusSeconds(3600);
        String token = signToken(userId, "alice@ledgerflux.local");

        ScheduledTransferResponse resp = new ScheduledTransferResponse(
                schedId, userId, src, dst, new BigDecimal("50.0000"), "USD", "Savings",
                scheduledAt, ScheduledTransferStatus.SCHEDULED, null, null, null, null, null,
                Instant.now(), Instant.now()
        );
        when(scheduleService.createScheduledTransfer(eq(userId), any(), eq("idem-1"), any())).thenReturn(resp);
        when(scheduleService.listScheduledTransfers(eq(userId), any()))
                .thenReturn(new PagedResponse<>(List.of(resp), 0, 20, 1, 1, true, true));

        mockMvc.perform(post("/api/v1/scheduled-transfers")
                        .header("Authorization", "Bearer " + token)
                        .header(CorrelationHeaders.IDEMPOTENCY_KEY, "idem-1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "sourceWalletId": "%s",
                                  "targetWalletId": "%s",
                                  "amount": 50.00,
                                  "scheduledAt": "%s",
                                  "description": "Savings"
                                }
                                """.formatted(src, dst, scheduledAt)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(schedId.toString()))
                .andExpect(jsonPath("$.status").value("SCHEDULED"));

        mockMvc.perform(get("/api/v1/scheduled-transfers")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].id").value(schedId.toString()));
    }

    @Test
    void returns403WhenAccessingAnotherUsersRecurringSchedule() throws Exception {
        UUID userId = UUID.randomUUID();
        UUID scheduleId = UUID.randomUUID();
        String token = signToken(userId, "bob@ledgerflux.local");

        when(scheduleService.getRecurringSchedule(userId, scheduleId))
                .thenThrow(new ScheduledPaymentAccessDeniedException("Access denied"));

        mockMvc.perform(get("/api/v1/recurring-payments/" + scheduleId)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("WALLET_ACCESS_DENIED"));
    }

    @Test
    void validatesCreateRecurringRequestBody() throws Exception {
        UUID userId = UUID.randomUUID();
        String token = signToken(userId, "carol@ledgerflux.local");

        mockMvc.perform(post("/api/v1/recurring-payments")
                        .header("Authorization", "Bearer " + token)
                        .header(CorrelationHeaders.IDEMPOTENCY_KEY, "idem-2")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "sourceWalletId": "%s",
                                  "targetWalletId": "%s",
                                  "amount": -10,
                                  "currency": "USD",
                                  "frequency": "MONTHLY",
                                  "startAt": "%s"
                                }
                                """.formatted(UUID.randomUUID(), UUID.randomUUID(), Instant.now().plusSeconds(3600))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("VALIDATION_ERROR"));
    }

    private static String signToken(UUID userId, String email) {
        NimbusJwtEncoder encoder = new NimbusJwtEncoder(
                new ImmutableSecret<>(JwtSecuritySupport.hmacSha256Key(TEST_SECRET)));
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer("https://auth.ledgerflux.local")
                .subject(userId.toString())
                .claim(JwtSecuritySupport.CLAIM_EMAIL, email)
                .issuedAt(now)
                .expiresAt(now.plusSeconds(600))
                .build();
        var header = org.springframework.security.oauth2.jwt.JwsHeader
                .with(org.springframework.security.oauth2.jose.jws.MacAlgorithm.HS256)
                .build();
        return encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
    }
}
