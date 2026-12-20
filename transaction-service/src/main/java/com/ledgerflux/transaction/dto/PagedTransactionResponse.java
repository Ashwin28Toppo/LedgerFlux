package com.ledgerflux.transaction.dto;

import org.springframework.data.domain.Page;

import java.util.List;

public record PagedTransactionResponse(
        List<TransactionHistoryResponse> content,
        int page,
        int size,
        long totalElements,
        int totalPages,
        boolean first,
        boolean last
) {
    public static PagedTransactionResponse from(Page<TransactionHistoryResponse> pageData) {
        return new PagedTransactionResponse(
                pageData.getContent(),
                pageData.getNumber(),
                pageData.getSize(),
                pageData.getTotalElements(),
                pageData.getTotalPages(),
                pageData.isFirst(),
                pageData.isLast()
        );
    }
}
