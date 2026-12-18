package com.ledgerflux.gateway.filter;

import com.ledgerflux.common.security.JwtSecuritySupport;
import com.ledgerflux.common.web.CorrelationHeaders;
import org.junit.jupiter.api.Test;
import org.springframework.mock.http.server.reactive.MockServerHttpRequest;
import org.springframework.mock.web.server.MockServerWebExchange;
import org.springframework.web.server.ServerWebExchange;
import org.springframework.web.server.WebFilterChain;
import reactor.core.publisher.Mono;

import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class CorrelationIdFilterTest {

    private final CorrelationIdFilter filter = new CorrelationIdFilter();

    @Test
    void generatesUuidCorrelationIdWhenMissingOrBlank() {
        MockServerWebExchange exchange = MockServerWebExchange.from(
                MockServerHttpRequest.get("/api/v1/wallets")
                        .header(CorrelationHeaders.CORRELATION_ID, "   ")
                        .build()
        );
        AtomicReference<ServerWebExchange> forwarded = new AtomicReference<>();
        WebFilterChain chain = ex -> {
            forwarded.set(ex);
            return Mono.empty();
        };

        filter.filter(exchange, chain).block();

        String downstreamHeader = forwarded.get().getRequest().getHeaders()
                .getFirst(CorrelationHeaders.CORRELATION_ID);
        String responseHeader = exchange.getResponse().getHeaders()
                .getFirst(CorrelationHeaders.CORRELATION_ID);

        assertTrue(JwtSecuritySupport.isValidUuid(downstreamHeader));
        assertEquals(downstreamHeader, responseHeader);
    }

    @Test
    void trimsAndPreservesValidCorrelationId() {
        MockServerWebExchange exchange = MockServerWebExchange.from(
                MockServerHttpRequest.get("/api/v1/wallets")
                        .header(CorrelationHeaders.CORRELATION_ID, "  trace.123-abc_9  ")
                        .build()
        );
        AtomicReference<ServerWebExchange> forwarded = new AtomicReference<>();
        WebFilterChain chain = ex -> {
            forwarded.set(ex);
            return Mono.empty();
        };

        filter.filter(exchange, chain).block();

        assertEquals("trace.123-abc_9",
                forwarded.get().getRequest().getHeaders().getFirst(CorrelationHeaders.CORRELATION_ID));
        assertEquals("trace.123-abc_9",
                exchange.getResponse().getHeaders().getFirst(CorrelationHeaders.CORRELATION_ID));
    }

    @Test
    void replacesInvalidOrOversizedCorrelationIdWithUuid() {
        String invalidValue = "bad value with spaces and newline";
        String oversized = "a".repeat(65);

        for (String bad : new String[]{invalidValue, oversized, "corr$bad!"}) {
            MockServerWebExchange exchange = MockServerWebExchange.from(
                    MockServerHttpRequest.get("/api/v1/wallets")
                            .header(CorrelationHeaders.CORRELATION_ID, bad)
                            .build()
            );
            AtomicReference<ServerWebExchange> forwarded = new AtomicReference<>();
            WebFilterChain chain = ex -> {
                forwarded.set(ex);
                return Mono.empty();
            };

            filter.filter(exchange, chain).block();

            String result = forwarded.get().getRequest().getHeaders()
                    .getFirst(CorrelationHeaders.CORRELATION_ID);
            assertNotEquals(bad, result);
            assertTrue(JwtSecuritySupport.isValidUuid(result));
            assertEquals(result, exchange.getResponse().getHeaders().getFirst(CorrelationHeaders.CORRELATION_ID));
        }
    }
}
