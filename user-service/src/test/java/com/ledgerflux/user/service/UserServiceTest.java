package com.ledgerflux.user.service;

import com.ledgerflux.user.domain.User;
import com.ledgerflux.user.domain.UserStatus;
import com.ledgerflux.user.dto.AuthResponse;
import com.ledgerflux.user.dto.LoginRequest;
import com.ledgerflux.user.dto.RegisterRequest;
import com.ledgerflux.user.dto.UpdateProfileRequest;
import com.ledgerflux.user.dto.UserProfileResponse;
import com.ledgerflux.user.exception.EmailAlreadyExistsException;
import com.ledgerflux.user.exception.InvalidCredentialsException;
import com.ledgerflux.user.exception.UserDisabledException;
import com.ledgerflux.user.exception.UserNotFoundException;
import com.ledgerflux.user.repository.UserRepository;
import com.ledgerflux.user.security.JwtTokenService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.lang.reflect.Field;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    @Mock
    private UserRepository userRepository;
    @Mock
    private PasswordEncoder passwordEncoder;
    @Mock
    private JwtTokenService jwtTokenService;

    private UserService userService;

    @BeforeEach
    void setUp() {
        userService = new UserService(userRepository, passwordEncoder, jwtTokenService);
    }

    @Test
    void registerNormalizesEmailHashesPasswordAndIssuesToken() {
        RegisterRequest request = new RegisterRequest("  Alice@Example.com ", "StrongPass123", "  Alice Smith ");
        when(userRepository.existsByEmailIgnoreCase("alice@example.com")).thenReturn(false);
        when(passwordEncoder.encode("StrongPass123")).thenReturn("$2a$12$hashed");
        when(userRepository.saveAndFlush(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
        when(jwtTokenService.generateToken(any(User.class))).thenReturn("jwt-token");
        when(jwtTokenService.getExpirationSeconds()).thenReturn(3600L);

        AuthResponse response = userService.register(request);

        ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).saveAndFlush(captor.capture());
        assertEquals("alice@example.com", captor.getValue().getEmail());
        assertEquals("$2a$12$hashed", captor.getValue().getPasswordHash());
        assertEquals("alice@example.com", response.email());
        assertEquals("Alice Smith", response.fullName());
        assertEquals("jwt-token", response.accessToken());
        assertEquals(3600L, response.expiresInSeconds());
    }

    @Test
    void registerThrowsConflictOnDuplicateEmail() {
        RegisterRequest request = new RegisterRequest("alice@example.com", "StrongPass123", "Alice");
        when(userRepository.existsByEmailIgnoreCase("alice@example.com")).thenReturn(true);

        assertThrows(EmailAlreadyExistsException.class, () -> userService.register(request));
    }

    @Test
    void registerTranslatesConcurrentUniqueViolationToConflict() {
        RegisterRequest request = new RegisterRequest("alice@example.com", "StrongPass123", "Alice");
        when(userRepository.existsByEmailIgnoreCase("alice@example.com")).thenReturn(false);
        when(passwordEncoder.encode("StrongPass123")).thenReturn("$2a$12$hashed");
        when(userRepository.saveAndFlush(any(User.class)))
                .thenThrow(new DataIntegrityViolationException("uq_users_email"));

        assertThrows(EmailAlreadyExistsException.class, () -> userService.register(request));
    }

    @Test
    void loginSucceedsWithMatchingCredentials() {
        UUID userId = UUID.randomUUID();
        User user = new User(userId, "alice@example.com", "$2a$12$hashed", "Alice");
        when(userRepository.findByEmailIgnoreCase("alice@example.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("StrongPass123", "$2a$12$hashed")).thenReturn(true);
        when(jwtTokenService.generateToken(user)).thenReturn("jwt-token");
        when(jwtTokenService.getExpirationSeconds()).thenReturn(3600L);

        AuthResponse response = userService.login(new LoginRequest("Alice@example.com", "StrongPass123"));

        assertEquals(userId, response.userId());
        assertEquals("jwt-token", response.accessToken());
    }

    @Test
    void loginRunsDummyPasswordCheckWhenEmailUnknown() {
        when(userRepository.findByEmailIgnoreCase("missing@example.com")).thenReturn(Optional.empty());

        assertThrows(InvalidCredentialsException.class,
                () -> userService.login(new LoginRequest("missing@example.com", "SomePass123")));

        verify(passwordEncoder).matches(eq("SomePass123"), anyString());
    }

    @Test
    void loginRejectsWrongPassword() {
        User user = new User(UUID.randomUUID(), "alice@example.com", "$2a$12$hashed", "Alice");
        when(userRepository.findByEmailIgnoreCase("alice@example.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("WrongPass", "$2a$12$hashed")).thenReturn(false);

        assertThrows(InvalidCredentialsException.class,
                () -> userService.login(new LoginRequest("alice@example.com", "WrongPass")));
    }

    @Test
    void loginRejectsDisabledUser() throws Exception {
        User user = new User(UUID.randomUUID(), "alice@example.com", "$2a$12$hashed", "Alice");
        Field statusField = User.class.getDeclaredField("status");
        statusField.setAccessible(true);
        statusField.set(user, UserStatus.DISABLED);

        when(userRepository.findByEmailIgnoreCase("alice@example.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("StrongPass123", "$2a$12$hashed")).thenReturn(true);

        assertThrows(UserDisabledException.class,
                () -> userService.login(new LoginRequest("alice@example.com", "StrongPass123")));
    }

    @Test
    void updateProfileFlushesAndUpdatesTimestamp() throws Exception {
        UUID userId = UUID.randomUUID();
        User user = new User(userId, "alice@example.com", "hash", "Alice");
        Instant previousUpdatedAt = Instant.now().minusSeconds(120);
        Field updatedAtField = User.class.getDeclaredField("updatedAt");
        updatedAtField.setAccessible(true);
        updatedAtField.set(user, previousUpdatedAt);

        when(userRepository.findById(userId)).thenReturn(Optional.of(user));
        when(userRepository.saveAndFlush(user)).thenReturn(user);

        UserProfileResponse response = userService.updateProfile(userId, new UpdateProfileRequest("  Alice Johnson  "));

        verify(userRepository).saveAndFlush(user);
        assertEquals("Alice Johnson", response.fullName());
        assertNotEquals(previousUpdatedAt, response.updatedAt());
        assertTrue(response.updatedAt().isAfter(previousUpdatedAt));
    }

    @Test
    void updateProfileThrowsWhenUserMissing() {
        UUID userId = UUID.randomUUID();
        when(userRepository.findById(userId)).thenReturn(Optional.empty());

        assertThrows(UserNotFoundException.class,
                () -> userService.updateProfile(userId, new UpdateProfileRequest("Alice")));
    }

    @Test
    void getProfileThrowsWhenUserMissing() {
        UUID userId = UUID.randomUUID();
        when(userRepository.findById(userId)).thenReturn(Optional.empty());

        assertThrows(UserNotFoundException.class, () -> userService.getProfile(userId));
    }

    @Test
    void userDomainRejectsNullOrBlankFields() {
        assertThrows(IllegalArgumentException.class, () -> new User(UUID.randomUUID(), " ", "hash", "Alice"));
        assertThrows(IllegalArgumentException.class, () -> new User(UUID.randomUUID(), "a@b.com", " ", "Alice"));
        assertThrows(IllegalArgumentException.class, () -> new User(UUID.randomUUID(), "a@b.com", "hash", " "));

        User user = new User(UUID.randomUUID(), "a@b.com", "hash", "Alice");
        assertThrows(IllegalArgumentException.class, () -> user.updateFullName("  "));
        assertThrows(IllegalArgumentException.class, () -> user.updateFullName(null));
    }
}
