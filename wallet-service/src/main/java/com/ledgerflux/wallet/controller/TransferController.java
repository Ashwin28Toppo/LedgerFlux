package com.ledgerflux.wallet.controller;

import com.ledgerflux.common.web.CorrelationHeaders;
import com.ledgerflux.wallet.dto.TransactionResponse;
import com.ledgerflux.wallet.dto.TransactionResult;
import com.ledgerflux.wallet.dto.TransferRequest;
import com.ledgerflux.wallet.service.FinancialTransactionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/transfers")
@SecurityRequirement(name = "bearerAuth")
@Tag(name = "Transfers", description = "Atomic wallet-to-wallet transfers")
public class TransferController {

    private final FinancialTransactionService transactionService;

    public TransferController(FinancialTransactionService transactionService) {
        this.transactionService = transactionService;
    }

    @PostMapping
    @Operation(summary = "Transfer funds between two wallets of the same currency")
    public ResponseEntity<TransactionResponse> transfer(
            @AuthenticationPrincipal Jwt jwt,
            @RequestHeader(value = CorrelationHeaders.IDEMPOTENCY_KEY, required = false) String idempotencyKey,
            @RequestHeader(value = CorrelationHeaders.CORRELATION_ID, required = false) String correlationId,
            @Valid @RequestBody TransferRequest request) {
        TransactionResult result = transactionService.transfer(
                WalletController.extractUserId(jwt), request, idempotencyKey, correlationId
        );
        return WalletController.toTransactionResponseEntity(result);
    }
}
