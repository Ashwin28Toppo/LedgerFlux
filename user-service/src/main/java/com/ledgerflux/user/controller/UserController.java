package com.ledgerflux.user.controller;

import com.ledgerflux.common.security.JwtSecuritySupport;
import com.ledgerflux.user.dto.UpdateProfileRequest;
import com.ledgerflux.user.dto.UserProfileResponse;
import com.ledgerflux.user.service.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/users")
@SecurityRequirement(name = "bearerAuth")
@Tag(name = "Users", description = "Authenticated user profile operations")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping("/me")
    @Operation(summary = "Get current authenticated user profile")
    public ResponseEntity<UserProfileResponse> getMyProfile(@AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.ok(userService.getProfile(extractUserId(jwt)));
    }

    @PatchMapping("/me")
    @Operation(summary = "Update current authenticated user profile")
    public ResponseEntity<UserProfileResponse> updateMyProfile(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody UpdateProfileRequest request) {
        return ResponseEntity.ok(userService.updateProfile(extractUserId(jwt), request));
    }

    private UUID extractUserId(Jwt jwt) {
        if (jwt == null || !JwtSecuritySupport.isValidUuid(jwt.getSubject())) {
            throw new IllegalArgumentException("Invalid JWT subject");
        }
        return UUID.fromString(jwt.getSubject());
    }
}
