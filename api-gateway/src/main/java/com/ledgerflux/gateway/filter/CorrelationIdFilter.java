package com.ledgerflux.gateway.filter;

import com.ledgerflux.common.web.CorrelationHeaders;
import org.springframework.core.Ordered;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import org.springframework.web.server.WebFilter;
import org.springframework.web.server.WebFilterChain;
import reactor.core.publisher.Mono;

import java.util.UUID;
import java.util.regex.Pattern;

/**
 * WebFilter running ahead of Spring Security so every request and response
 * (including security rejections) carries a sanitized X-Correlation-Id header.
 */
@Component
public class CorrelationIdFilter implements WebFilter, Ordered {

    private static final Pattern VALID_CORRELATION_ID = Pattern.compile("^[a-zA-Z0-9._-]{1,64}$");

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, WebFilterChain chain) {
        String existing = exchange.getRequest().getHeaders().getFirst(CorrelationHeaders.CORRELATION_ID);
        String correlationId = sanitizeOrGenerate(existing);

        ServerHttpRequest mutatedRequest = exchange.getRequest()
                .mutate()
                .header(CorrelationHeaders.CORRELATION_ID, correlationId)
                .build();

        exchange.getResponse().getHeaders().set(CorrelationHeaders.CORRELATION_ID, correlationId);

        return chain.filter(exchange.mutate().request(mutatedRequest).build());
    }

    static String sanitizeOrGenerate(String rawHeader) {
        if (rawHeader == null) {
            return UUID.randomUUID().toString();
        }
        String trimmed = rawHeader.trim();
        if (VALID_CORRELATION_ID.matcher(trimmed).matches()) {
            return trimmed;
        }
        return UUID.randomUUID().toString();
    }

    @Override
    public int getOrder() {
        return Ordered.HIGHEST_PRECEDENCE;
    }
}
