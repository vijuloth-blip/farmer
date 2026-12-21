package com.smartkrishi.controller;

import com.smartkrishi.audit.AuditLogService;
import com.smartkrishi.common.ApiResponse;
import com.smartkrishi.common.RoleHierarchy;
import com.smartkrishi.config.JwtService;
import com.smartkrishi.model.User;
import com.smartkrishi.repository.UserRepository;
import com.smartkrishi.service.AdminSecurityService;
import org.springframework.http.CacheControl;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.List;

@RestController
@RequestMapping("/api/v1")
public class AuthController {
    private final UserRepository userRepo;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final AdminSecurityService secService;
    private final AuditLogService audit;

    public AuthController(UserRepository userRepo, PasswordEncoder encoder, JwtService jwt,
                          AdminSecurityService secService, AuditLogService audit) {
        this.userRepo = userRepo;
        this.encoder = encoder;
        this.jwt = jwt;
        this.secService = secService;
        this.audit = audit;
    }

    @PostMapping({"/auth/login", "/employee/auth/login", "/admin/auth/login"})
    public ResponseEntity<ApiResponse<Map<String, Object>>> login(
            @RequestBody Map<String, String> body, HttpServletRequest req) {
        String identifier = body.getOrDefault("identifier", body.getOrDefault("email", "")).trim();
        String password = body.getOrDefault("password", "");
        String path = req.getRequestURI();
        boolean farmer = path.endsWith("/v1/auth/login");
        User user = userRepo.findByEmailIgnoreCase(identifier).orElse(null);
        // Farmer and employee IDs are login aliases; mobile numbers are not credentials.
        if (user == null && (farmer || path.contains("/employee/"))) {
            user = userRepo.findByUsernameCodeIgnoreCase(identifier).orElse(null);
        }

        if (user == null || !user.isActive() || !"ACTIVE".equalsIgnoreCase(user.getStatus())) {
            return ResponseEntity.status(401).body(ApiResponse.fail("Invalid credentials"));
        }
        if (user.getLockedUntil() != null) {
            if (user.getLockedUntil().isAfter(LocalDateTime.now())) {
                return ResponseEntity.status(423).body(ApiResponse.fail("Account temporarily locked"));
            }
            user.setLockedUntil(null);
            user.setFailedAttempts(0);
        }
        if (!encoder.matches(password, user.getPasswordHash())) {
            recordFailure(user, req);
            return ResponseEntity.status(401).body(ApiResponse.fail("Invalid credentials"));
        }
        if (farmer && !RoleHierarchy.isFarmer(user.getRole())) {
            return ResponseEntity.status(403).body(ApiResponse.fail("Farmer role required", List.of("PORTAL_MISMATCH")));
        }
        if (path.contains("/admin/") && !RoleHierarchy.isAdmin(user.getRole())) {
            return ResponseEntity.status(403).body(ApiResponse.fail("Admin privileges required", List.of("PORTAL_MISMATCH")));
        }
        if (path.contains("/employee/") && (!RoleHierarchy.isStaff(user.getRole()) || RoleHierarchy.isAdmin(user.getRole()))) {
            return ResponseEntity.status(403).body(ApiResponse.fail("Employee role required", List.of("PORTAL_MISMATCH")));
        }
        if (user.getTempPasswordExpiresAt() != null && user.getTempPasswordExpiresAt().isBefore(LocalDateTime.now())
                && user.isForcePasswordChange()) {
            return ResponseEntity.status(403).body(ApiResponse.fail("Temporary password expired; request Admin reset", List.of("TEMP_PASSWORD_EXPIRED")));
        }

        if (user.isForcePasswordChange()) {
            String next = body.getOrDefault("newPassword", "");
            if (next.isBlank()) return ResponseEntity.ok(ApiResponse.ok("Choose a new password", Map.of("forcePasswordChange", true)));
            if (next.length() < 12 || next.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 72 || encoder.matches(next, user.getPasswordHash()))
                return ResponseEntity.badRequest().body(ApiResponse.fail("Choose a different password with at least 12 characters"));
            user.setPasswordHash(encoder.encode(next));
            user.setForcePasswordChange(false);
            user.setPasswordChangedAt(LocalDateTime.now());
            user.setTempPasswordExpiresAt(null);
            user.setTokenVersion(user.getTokenVersion() + 1);
        }
        user.setFailedAttempts(0);
        user.setLockedUntil(null);
        userRepo.save(user);

        String token = jwt.issueAccessToken(user);
        return ResponseEntity.ok(ApiResponse.ok("Login successful", Map.of(
                "token", token,
                "role", user.getRole(),
                // Existing email-only accounts can have no optional display code.
                "usernameCode", java.util.Objects.requireNonNullElse(user.getUsernameCode(), ""),
                "preferredLang", java.util.Objects.requireNonNullElse(user.getPreferredLang(), "en"),
                "forcePasswordChange", user.isForcePasswordChange()
        )));
    }

    @PostMapping("/farmer/change-password")
    public ResponseEntity<ApiResponse<?>> changeFarmerPassword(@AuthenticationPrincipal User user,
            @RequestBody Map<String,String> body,HttpServletRequest req) {
        if(user==null||!RoleHierarchy.isFarmer(user.getRole()))return ResponseEntity.status(403).body(ApiResponse.fail("Farmer required"));
        String next=body.getOrDefault("newPassword","");
        if(next.length()<12||next.getBytes(java.nio.charset.StandardCharsets.UTF_8).length>72||encoder.matches(next,user.getPasswordHash()))
            return ResponseEntity.badRequest().body(ApiResponse.fail("Use a new password of at least 12 characters and at most 72 bytes"));
        if(user.getLockedUntil()!=null&&user.getLockedUntil().isAfter(LocalDateTime.now()))return ResponseEntity.status(423).body(ApiResponse.fail("Account temporarily locked"));
        if(!encoder.matches(body.getOrDefault("password",""),user.getPasswordHash())){
            recordFailure(user,req);return ResponseEntity.status(401).body(ApiResponse.fail("Invalid credentials"));
        }
        user.setPasswordHash(encoder.encode(next));user.setPasswordChangedAt(LocalDateTime.now());user.setTokenVersion(user.getTokenVersion()+1);
        user.setFailedAttempts(0);user.setLockedUntil(null);userRepo.save(user);
        audit.append(user.getId(),user.getRole(),user.getUsernameCode(),null,"CHANGE_PASSWORD","USER",user.getId().toString(),null,null,"Farmer changed password",req.getRemoteAddr());
        return ResponseEntity.ok(ApiResponse.ok(Map.of("saved",true)));
    }

    @GetMapping("/session")
    public ResponseEntity<ApiResponse<Map<String, Object>>> session(@AuthenticationPrincipal User user) {
        if (user == null) {
            return ResponseEntity.status(401).body(ApiResponse.fail("Sign in required"));
        }
        return ResponseEntity.ok(ApiResponse.ok("Session active", Map.of("role", user.getRole())));
    }

    private void recordFailure(User user, HttpServletRequest req) {
        user.setFailedAttempts(user.getFailedAttempts() + 1);
        if (user.getFailedAttempts() >= secService.getPolicy().getMaxFailedLogins()) {
            user.setLockedUntil(LocalDateTime.now().plusMinutes(secService.getPolicy().getLockoutMin()));
            audit.append(user.getId(), user.getRole(), user.getUsernameCode(), user.getId(),
                    "LOGIN_LOCKOUT", "USER", user.getUsernameCode(), null,
                    null, "Failed sign-in attempts", req.getRemoteAddr());
        }
        userRepo.save(user);
    }

}

