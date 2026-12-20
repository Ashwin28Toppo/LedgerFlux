package com.ledgerflux.wallet.controller;

import com.ledgerflux.common.security.JwtSecuritySupport;
import com.ledgerflux.common.web.CorrelationHeaders;
import com.ledgerflux.wallet.dto.CreateWalletRequest;
import com.ledgerflux.wallet.dto.DepositRequest;
import com.ledgerflux.wallet.dto.TransactionResponse;
import com.ledgerflux.wallet.dto.TransactionResult;
import com.ledgerflux.wallet.dto.WalletResponse;
import com.ledgerflux.wallet.dto.WithdrawRequest;
import com.ledgerflux.wallet.service.FinancialTransactionService;
import com.ledgerflux.wallet.service.WalletService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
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

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/wallets")
@SecurityRequirement(name = "bearerAuth")
@Tag(name = "Wallets", description = "Wallet management, deposits, and withdrawals")
public class WalletController {

    private final WalletService walletService;
    private final FinancialTransactionService transactionService;

    public WalletController(
            WalletService walletService,
            FinancialTransactionService transactionService) {
        this.walletService = walletService;
        this.transactionService = transactionService;
    }

    @PostMapping
    @Operation(summary = "Create a wallet for an ISO-4217 currency")
    public ResponseEntity<WalletResponse> createWallet(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody CreateWalletRequest request) {
        WalletResponse response = walletService.createWallet(extractUserId(jwt), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping
    @Operation(summary = "List all wallets belonging to the authenticated user")
    public ResponseEntity<List<WalletResponse>> listWallets(@AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.ok(walletService.listWallets(extractUserId(jwt)));
    }

    @GetMapping("/{walletId}")
    @Operation(summary = "Get a specific wallet belonging to the authenticated user")
    public ResponseEntity<WalletResponse> getWallet(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID walletId) {
        return ResponseEntity.ok(walletService.getWallet(extractUserId(jwt), walletId));
    }

    @PostMapping("/{walletId}/deposit")
    @Operation(summary = "Deposit funds into an owned wallet")
    public ResponseEntity<TransactionResponse> deposit(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID walletId,
            @RequestHeader(value = CorrelationHeaders.IDEMPOTENCY_KEY, required = false) String idempotencyKey,
            @RequestHeader(value = CorrelationHeaders.CORRELATION_ID, required = false) String correlationId,
            @Valid @RequestBody DepositRequest request) {
        TransactionResult result = transactionService.deposit(
                extractUserId(jwt), walletId, request, idempotencyKey, correlationId
        );
        return toTransactionResponseEntity(result);
    }

    @PostMapping("/{walletId}/withdraw")
    @Operation(summary = "Withdraw funds from an owned wallet")
    public ResponseEntity<TransactionResponse> withdraw(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID walletId,
            @RequestHeader(value = CorrelationHeaders.IDEMPOTENCY_KEY, required = false) String idempotencyKey,
            @RequestHeader(value = CorrelationHeaders.CORRELATION_ID, required = false) String correlationId,
            @Valid @RequestBody WithdrawRequest request) {
        TransactionResult result = transactionService.withdraw(
                extractUserId(jwt), walletId, request, idempotencyKey, correlationId
        );
        return toTransactionResponseEntity(result);
    }

    static ResponseEntity<TransactionResponse> toTransactionResponseEntity(TransactionResult result) {
        ResponseEntity.BodyBuilder builder = ResponseEntity.ok();
        if (result.replayed()) {
            builder.header(CorrelationHeaders.IDEMPOTENT_REPLAYED, "true");
        }
        return builder.body(result.response());
    }

    static UUID extractUserId(Jwt jwt) {
        if (jwt == null || !JwtSecuritySupport.isValidUuid(jwt.getSubject())) {
            throw new IllegalArgumentException("Invalid JWT subject");
        }
        return UUID.fromString(jwt.getSubject());
    }
}
