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
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;
import java.util.UUID;

@Service
public class UserService {

    /**
     * Fixed BCrypt cost-12 hash used to equalize login response timing when an email is unknown.
     */
    private static final String DUMMY_BCRYPT_HASH =
            "$2a$12$R9h/cIPz0gi.URNNX3kh2OPST9/PgBkqquzi.Ss7KIUgO2t0jWMUW";

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenService jwtTokenService;

    public UserService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtTokenService jwtTokenService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtTokenService = jwtTokenService;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String normalizedEmail = User.normalizeEmail(request.email());
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new EmailAlreadyExistsException(normalizedEmail);
        }

        User user = new User(
                UUID.randomUUID(),
                normalizedEmail,
                passwordEncoder.encode(request.password()),
                request.fullName()
        );

        User saved;
        try {
            saved = userRepository.saveAndFlush(user);
        } catch (DataIntegrityViolationException ex) {
            throw new EmailAlreadyExistsException(normalizedEmail);
        }

        String token = jwtTokenService.generateToken(saved);
        return new AuthResponse(
                saved.getId(),
                saved.getEmail(),
                saved.getFullName(),
                token,
                jwtTokenService.getExpirationSeconds()
        );
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        String normalizedEmail = User.normalizeEmail(request.email());
        Optional<User> optionalUser = userRepository.findByEmailIgnoreCase(normalizedEmail);

        if (optionalUser.isEmpty()) {
            passwordEncoder.matches(request.password(), DUMMY_BCRYPT_HASH);
            throw new InvalidCredentialsException();
        }

        User user = optionalUser.get();
        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new InvalidCredentialsException();
        }
        if (user.getStatus() != UserStatus.ACTIVE) {
            throw new UserDisabledException();
        }

        String token = jwtTokenService.generateToken(user);
        return new AuthResponse(
                user.getId(),
                user.getEmail(),
                user.getFullName(),
                token,
                jwtTokenService.getExpirationSeconds()
        );
    }

    @Transactional(readOnly = true)
    public UserProfileResponse getProfile(UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException(userId));
        return toProfileResponse(user);
    }

    @Transactional
    public UserProfileResponse updateProfile(UUID userId, UpdateProfileRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException(userId));
        user.updateFullName(request.fullName());
        User saved = userRepository.saveAndFlush(user);
        return toProfileResponse(saved);
    }

    private UserProfileResponse toProfileResponse(User user) {
        return new UserProfileResponse(
                user.getId(),
                user.getEmail(),
                user.getFullName(),
                user.getStatus(),
                user.getCreatedAt(),
                user.getUpdatedAt()
        );
    }
}
