package com.ledgerflux.wallet.controller;

import com.ledgerflux.common.web.CorrelationHeaders;
import com.ledgerflux.wallet.dto.CreateRecurringScheduleRequest;
import com.ledgerflux.wallet.dto.PagedResponse;
import com.ledgerflux.wallet.dto.RecurringScheduleResponse;
import com.ledgerflux.wallet.service.PaymentScheduleService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/recurring-payments")
@SecurityRequirement(name = "bearerAuth")
@Tag(name = "Recurring Payments", description = "Recurring wallet-to-wallet payment schedules")
public class RecurringPaymentController {

    private final PaymentScheduleService scheduleService;

    public RecurringPaymentController(PaymentScheduleService scheduleService) {
        this.scheduleService = scheduleService;
    }

    @PostMapping
    @Operation(summary = "Create a recurring payment schedule")
    public ResponseEntity<RecurringScheduleResponse> create(
            @AuthenticationPrincipal Jwt jwt,
            @RequestHeader(value = CorrelationHeaders.IDEMPOTENCY_KEY, required = false) String idempotencyKey,
            @Valid @RequestBody CreateRecurringScheduleRequest request) {
        RecurringScheduleResponse response = scheduleService.createRecurringSchedule(
                WalletController.extractUserId(jwt), request, idempotencyKey);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping
    @Operation(summary = "List authenticated user's recurring payment schedules")
    public PagedResponse<RecurringScheduleResponse> list(
            @AuthenticationPrincipal Jwt jwt,
            @PageableDefault(size = 20) Pageable pageable) {
        return scheduleService.listRecurringSchedules(WalletController.extractUserId(jwt), pageable);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get recurring payment schedule details")
    public RecurringScheduleResponse get(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable("id") UUID id) {
        return scheduleService.getRecurringSchedule(WalletController.extractUserId(jwt), id);
    }

    @PostMapping("/{id}/cancel")
    @Operation(summary = "Cancel an active recurring payment schedule")
    public RecurringScheduleResponse cancel(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable("id") UUID id) {
        return scheduleService.cancelRecurringSchedule(WalletController.extractUserId(jwt), id);
    }
}
