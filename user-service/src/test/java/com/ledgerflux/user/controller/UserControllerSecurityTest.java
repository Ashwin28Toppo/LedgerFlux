package com.ledgerflux.user.controller;

import com.ledgerflux.common.web.CorrelationHeaders;
import com.ledgerflux.user.config.JwtConfig;
import com.ledgerflux.user.config.SecurityConfig;
import com.ledgerflux.user.domain.User;
import com.ledgerflux.user.domain.UserStatus;
import com.ledgerflux.user.dto.AuthResponse;
import com.ledgerflux.user.dto.UserProfileResponse;
import com.ledgerflux.user.exception.EmailAlreadyExistsException;
import com.ledgerflux.user.exception.InvalidCredentialsException;
import com.ledgerflux.user.exception.UserDisabledException;
import com.ledgerflux.user.security.JsonAccessDeniedHandler;
import com.ledgerflux.user.security.JsonAuthenticationEntryPoint;
import com.ledgerflux.user.security.JwtTokenService;
import com.ledgerflux.user.service.UserService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {AuthController.class, UserController.class})
@Import({
        SecurityConfig.class,
        JwtConfig.class,
        JwtTokenService.class,
        JsonAuthenticationEntryPoint.class,
        JsonAccessDeniedHandler.class
})
@TestPropertySource(properties = {
        "ledgerflux.jwt.secret=ledgerflux-test-jwt-secret-key-at-least-32-bytes",
        "ledgerflux.jwt.issuer=https://auth.ledgerflux.local",
        "ledgerflux.jwt.expiration-seconds=3600"
})
class UserControllerSecurityTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtTokenService jwtTokenService;

    @MockitoBean
    private UserService userService;

    @Test
    void registerReturns201ForValidPayload() throws Exception {
        UUID userId = UUID.randomUUID();
        when(userService.register(any()))
                .thenReturn(new AuthResponse(userId, "alice@example.com", "Alice", "jwt-token", 3600L));

        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"alice@example.com","password":"StrongPass123","fullName":"Alice"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.userId").value(userId.toString()))
                .andExpect(jsonPath("$.accessToken").value("jwt-token"));
    }

    @Test
    void registerRejectsInvalidPayloadWith400ValidationError() throws Exception {
        mockMvc.perform(post("/api/v1/auth/register")
                        .header(CorrelationHeaders.CORRELATION_ID, "corr-123")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"bad-email","password":"short","fullName":""}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.correlationId").value("corr-123"));
    }

    @Test
    void registerRejectsMalformedJsonWith400() throws Exception {
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{invalid-json"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("MALFORMED_JSON"));
    }

    @Test
    void registerReturns409OnDuplicateEmail() throws Exception {
        when(userService.register(any())).thenThrow(new EmailAlreadyExistsException("alice@example.com"));

        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"alice@example.com","password":"StrongPass123","fullName":"Alice"}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("EMAIL_ALREADY_EXISTS"));
    }

    @Test
    void loginReturns401And403ErrorBodies() throws Exception {
        doThrow(new InvalidCredentialsException()).when(userService).login(any());

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"alice@example.com","password":"WrongPassword"}
                                """))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("INVALID_CREDENTIALS"));

        doThrow(new UserDisabledException()).when(userService).login(any());

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"alice@example.com","password":"StrongPass123"}
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("USER_DISABLED"));
    }

    @Test
    void usersMeRejectsUnauthenticatedAndInvalidTokensWithJson401() throws Exception {
        mockMvc.perform(get("/api/v1/users/me")
                        .header(CorrelationHeaders.CORRELATION_ID, "corr-unauth"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.error").value("UNAUTHORIZED"))
                .andExpect(jsonPath("$.path").value("/api/v1/users/me"))
                .andExpect(jsonPath("$.correlationId").value("corr-unauth"));

        mockMvc.perform(get("/api/v1/users/me")
                        .header("Authorization", "Bearer tampered.jwt.token"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("UNAUTHORIZED"));
    }

    @Test
    void usersMeAllowsValidJwtAndUpdatesProfile() throws Exception {
        UUID userId = UUID.randomUUID();
        User user = new User(userId, "alice@example.com", "hashed", "Alice");
        String token = jwtTokenService.generateToken(user);
        Instant now = Instant.now();

        when(userService.getProfile(userId))
                .thenReturn(new UserProfileResponse(userId, "alice@example.com", "Alice", UserStatus.ACTIVE, now, now));
        when(userService.updateProfile(eq(userId), any()))
                .thenReturn(new UserProfileResponse(userId, "alice@example.com", "Alice Updated", UserStatus.ACTIVE, now, now.plusSeconds(5)));

        mockMvc.perform(get("/api/v1/users/me")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("alice@example.com"));

        mockMvc.perform(patch("/api/v1/users/me")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"Alice Updated"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fullName").value("Alice Updated"));
    }
}
