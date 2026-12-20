package com.ledgerflux.wallet.controller;

import com.ledgerflux.common.web.CorrelationHeaders;
import com.ledgerflux.wallet.dto.CreateScheduledTransferRequest;
import com.ledgerflux.wallet.dto.PagedResponse;
import com.ledgerflux.wallet.dto.ScheduledTransferResponse;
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
@RequestMapping("/api/v1/scheduled-transfers")
@SecurityRequirement(name = "bearerAuth")
@Tag(name = "Scheduled Transfers", description = "One-time future wallet transfers")
public class ScheduledTransferController {

    private final PaymentScheduleService scheduleService;

    public ScheduledTransferController(PaymentScheduleService scheduleService) {
        this.scheduleService = scheduleService;
    }

    @PostMapping
    @Operation(summary = "Schedule a future wallet-to-wallet transfer")
    public ResponseEntity<ScheduledTransferResponse> create(
            @AuthenticationPrincipal Jwt jwt,
            @RequestHeader(value = CorrelationHeaders.IDEMPOTENCY_KEY, required = false) String idempotencyKey,
            @RequestHeader(value = CorrelationHeaders.CORRELATION_ID, required = false) String correlationId,
            @Valid @RequestBody CreateScheduledTransferRequest request) {
        ScheduledTransferResponse response = scheduleService.createScheduledTransfer(
                WalletController.extractUserId(jwt), request, idempotencyKey, correlationId);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping
    @Operation(summary = "List authenticated user's scheduled transfers")
    public PagedResponse<ScheduledTransferResponse> list(
            @AuthenticationPrincipal Jwt jwt,
            @PageableDefault(size = 20) Pageable pageable) {
        return scheduleService.listScheduledTransfers(WalletController.extractUserId(jwt), pageable);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get scheduled transfer details")
    public ScheduledTransferResponse get(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable("id") UUID id) {
        return scheduleService.getScheduledTransfer(WalletController.extractUserId(jwt), id);
    }

    @PostMapping("/{id}/cancel")
    @Operation(summary = "Cancel a pending scheduled transfer")
    public ScheduledTransferResponse cancel(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable("id") UUID id) {
        return scheduleService.cancelScheduledTransfer(WalletController.extractUserId(jwt), id);
    }
}
