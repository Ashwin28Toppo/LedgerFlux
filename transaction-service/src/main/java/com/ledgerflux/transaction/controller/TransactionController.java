package com.ledgerflux.transaction.controller;

import com.ledgerflux.common.security.JwtSecuritySupport;
import com.ledgerflux.transaction.dto.PagedTransactionResponse;
import com.ledgerflux.transaction.dto.TransactionFilter;
import com.ledgerflux.transaction.dto.TransactionHistoryResponse;
import com.ledgerflux.transaction.service.TransactionHistoryService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/transactions")
@SecurityRequirement(name = "bearerAuth")
@Tag(name = "Transactions", description = "Read-only financial transaction history")
public class TransactionController {

    private final TransactionHistoryService transactionHistoryService;

    public TransactionController(TransactionHistoryService transactionHistoryService) {
        this.transactionHistoryService = transactionHistoryService;
    }

    @GetMapping
    @Operation(summary = "List authenticated user's transaction history with pagination and filters")
    public ResponseEntity<PagedTransactionResponse> listTransactions(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String currency,
            @RequestParam(required = false) UUID walletId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to,
            @PageableDefault(size = 20) Pageable pageable) {
        TransactionFilter filter = new TransactionFilter(type, currency, walletId, from, to);
        return ResponseEntity.ok(transactionHistoryService.listTransactions(extractUserId(jwt), filter, pageable));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get a specific transaction by transaction_id if visible to the authenticated user")
    public ResponseEntity<TransactionHistoryResponse> getTransaction(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID id) {
        return ResponseEntity.ok(transactionHistoryService.getTransaction(extractUserId(jwt), id));
    }

    private static UUID extractUserId(Jwt jwt) {
        if (jwt == null || !JwtSecuritySupport.isValidUuid(jwt.getSubject())) {
            throw new IllegalArgumentException("Invalid JWT subject");
        }
        return UUID.fromString(jwt.getSubject());
    }
}
