package com.smartkrishi.controller;

import com.smartkrishi.common.ApiResponse;
import com.smartkrishi.model.SecurityPolicy;
import com.smartkrishi.model.User;
import com.smartkrishi.repository.PasswordResetEventRepository;
import com.smartkrishi.repository.SecurityThreatEventRepository;
import com.smartkrishi.repository.UserRepository;
import com.smartkrishi.service.AdminSecurityService;
import com.smartkrishi.service.TotpService;
import com.smartkrishi.config.JwtService;
import io.jsonwebtoken.Claims;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.time.LocalDateTime;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/admin/security")
public class AdminSecurityController {
    private final AdminSecurityService secService;
    private final UserRepository userRepo;
    private final PasswordResetEventRepository resetRepo;
    private final SecurityThreatEventRepository threatRepo;
    private final TotpService totp;
    private final JwtService jwt;

    public AdminSecurityController(AdminSecurityService secService, UserRepository userRepo,
                                   PasswordResetEventRepository resetRepo,
                                   SecurityThreatEventRepository threatRepo, TotpService totp, JwtService jwt) {
        this.secService = secService;
        this.userRepo = userRepo;
        this.resetRepo = resetRepo;
        this.threatRepo = threatRepo;
        this.totp = totp;
        this.jwt = jwt;
    }

    @PostMapping("/step-up")
    public ResponseEntity<ApiResponse<Map<String, Object>>> stepUp(Authentication auth,
            @RequestBody Map<String, String> body) {
        User actor = (User) auth.getPrincipal();
        if (!"SUPER_ADMIN".equals(actor.getRole()) || !actor.isMfaEnrolled()
                || !totp.verifyCode(actor.getMfaSecretEnc(), body.get("otp"))) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(ApiResponse.fail("Administrator authenticator verification failed"));
        }
        return ResponseEntity.ok(ApiResponse.ok("Step-up verified", Map.of("token", jwt.issueAccessToken(actor, true))));
    }

    private boolean isStepUpValid(Authentication auth) {
        if (auth.getCredentials() instanceof Claims c) {
            Long exp = c.get("stepUpExp", Long.class);
            return exp != null && exp > Instant.now().getEpochSecond();
        }
        return false;
    }

    @GetMapping("/users")
    public ApiResponse<Page<User>> listUsers(
            @RequestParam(defaultValue = "all") String role,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        return ApiResponse.ok(secService.listUsersByFilter(role,
                PageRequest.of(Math.max(0, page), Math.min(100, Math.max(1, size)))));
    }

    @GetMapping("/global-policy")
    public ApiResponse<SecurityPolicy> getGlobalPolicy() {
        return ApiResponse.ok(secService.getPolicy());
    }

    @PatchMapping("/global-policy")
    public ApiResponse<SecurityPolicy> patchGlobalPolicy(
            Authentication auth, HttpServletRequest req,
            @RequestBody Map<String, Object> body) {
        User actor = (User) auth.getPrincipal();
        String reason = String.valueOf(body.getOrDefault("reason", ""));
        return ApiResponse.ok("Security policy updated",
                secService.updateGlobalPolicy(actor, body, isStepUpValid(auth), reason, req.getRemoteAddr()));
    }

    @PatchMapping("/users/{id}/2fa")
    public ApiResponse<User> toggleUser2fa(
            Authentication auth, HttpServletRequest req,
            @PathVariable Long id,
            @RequestBody Map<String, Object> body) {
        User actor = (User) auth.getPrincipal();
        Boolean overrideVal = body.containsKey("is2faRequiredOverride") ? (Boolean) body.get("is2faRequiredOverride") : null;
        String reason = String.valueOf(body.getOrDefault("reason", ""));
        return ApiResponse.ok("User 2FA updated",
                secService.toggleUser2fa(actor, id, overrideVal, reason, req.getRemoteAddr()));
    }

    @PostMapping("/users/{id}/reset-password")
    public ApiResponse<Map<String, Object>> resetPassword(
            Authentication auth, HttpServletRequest req,
            @PathVariable Long id,
            @RequestBody Map<String, Object> body) {
        User actor = (User) auth.getPrincipal();
        String mode = String.valueOf(body.getOrDefault("mode", "OTP_LINK"));
        String reason = String.valueOf(body.getOrDefault("reason", ""));
        return ApiResponse.ok("Password reset processed and active sessions revoked",
                secService.resetPassword(actor, id, mode, reason, req.getRemoteAddr()));
    }

    @GetMapping("/employees/next-id")
    public ApiResponse<Map<String, String>> nextEmployeeId(@RequestParam(defaultValue = "DVG") String districtCode) {
        return ApiResponse.ok(Map.of("nextEmployeeId", secService.previewNextEmployeeId(districtCode)));
    }

    @PostMapping("/employees/create-credentials")
    public ResponseEntity<ApiResponse<Map<String, Object>>> createEmployee(
            Authentication auth, HttpServletRequest req,
            @RequestBody Map<String, Object> body) {
        User actor = (User) auth.getPrincipal();
        Map<String, Object> created = secService.createEmployeeCredentials(
                actor,
                String.valueOf(body.getOrDefault("fullName", "")),
                String.valueOf(body.getOrDefault("role", "FIELD_OFFICER")),
                String.valueOf(body.getOrDefault("districtCode", "DVG")),
                String.valueOf(body.getOrDefault("assignedBlock", "Davangere Rural")),
                (String) body.get("email"),
                (String) body.get("mobile"),
                Boolean.TRUE.equals(body.getOrDefault("require2faOnFirstLogin", true)),
                Boolean.TRUE.equals(body.getOrDefault("forcePasswordChange", true)),
                req.getRemoteAddr()
        );
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Employee ID created. Copy the temporary password now — it is shown once.", created));
    }

    @PostMapping("/sessions/revoke-all")
    public ApiResponse<Map<String, Object>> revokeAll(
            Authentication auth, HttpServletRequest req,
            @RequestBody Map<String, Object> body) {
        User actor = (User) auth.getPrincipal();
        String reason = String.valueOf(body.getOrDefault("reason", "Emergency revocation"));
        int count = secService.revokeAllSessions(actor, isStepUpValid(auth), reason, req.getRemoteAddr());
        return ApiResponse.ok("All active sessions revoked", Map.of("sessionsRevoked", count));
    }

    @GetMapping("/threats")
    public ApiResponse<Map<String, Object>> threats() {
        return ApiResponse.ok(Map.of(
                "recentThreats", threatRepo.findTop50ByOrderByCreatedAtDesc(),
                "resetsLast30Days", resetRepo.countByCreatedAtAfter(LocalDateTime.now().minusDays(30)),
                "openThreatCount", threatRepo.countByResolvedFalse()
        ));
    }
}
