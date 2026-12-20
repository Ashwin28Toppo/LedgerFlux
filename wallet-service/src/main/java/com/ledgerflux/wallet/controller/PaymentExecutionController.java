package com.ledgerflux.wallet.controller;

import com.ledgerflux.wallet.domain.ExecutionAttemptStatus;
import com.ledgerflux.wallet.dto.PagedResponse;
import com.ledgerflux.wallet.dto.PaymentExecutionResponse;
import com.ledgerflux.wallet.service.PaymentScheduleService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/payment-executions")
@SecurityRequirement(name = "bearerAuth")
@Tag(name = "Payment Executions", description = "Execution history for scheduled and recurring payments")
public class PaymentExecutionController {

    private final PaymentScheduleService scheduleService;

    public PaymentExecutionController(PaymentScheduleService scheduleService) {
        this.scheduleService = scheduleService;
    }

    @GetMapping
    @Operation(summary = "List individual scheduled and recurring payment execution attempts")
    public PagedResponse<PaymentExecutionResponse> list(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(value = "scheduledTransferId", required = false) UUID scheduledTransferId,
            @RequestParam(value = "recurringScheduleId", required = false) UUID recurringScheduleId,
            @RequestParam(value = "status", required = false) ExecutionAttemptStatus status,
            @PageableDefault(size = 20) Pageable pageable) {
        return scheduleService.listExecutionHistory(
                WalletController.extractUserId(jwt),
                scheduledTransferId,
                recurringScheduleId,
                status,
                pageable
        );
    }
}
