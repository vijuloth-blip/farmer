package com.smartkrishi.controller;

import com.smartkrishi.audit.AuditLogService;
import com.smartkrishi.common.ApiResponse;
import com.smartkrishi.common.RoleHierarchy;
import com.smartkrishi.config.JwtService;
import com.smartkrishi.model.User;
import com.smartkrishi.repository.UserRepository;
import com.smartkrishi.service.AdminSecurityService;
import com.smartkrishi.service.TotpService;
import com.smartkrishi.service.FarmerLoginQuestion;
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
    private final TotpService totp;
    private final FarmerLoginQuestion farmerQuestion;

    public AuthController(UserRepository userRepo, PasswordEncoder encoder, JwtService jwt,
                          AdminSecurityService secService, AuditLogService audit, TotpService totp, FarmerLoginQuestion farmerQuestion) {
        this.userRepo = userRepo;
        this.encoder = encoder;
        this.jwt = jwt;
        this.secService = secService;
        this.audit = audit;
        this.totp = totp;
        this.farmerQuestion = farmerQuestion;
    }

    @GetMapping("/auth/login-question")
    public ResponseEntity<ApiResponse<FarmerLoginQuestion.Question>> farmerQuestion() {
        var question = farmerQuestion.issue();
        if (question == null) {
            return ResponseEntity.status(429).cacheControl(CacheControl.noStore())
                .body(ApiResponse.fail("Please wait before requesting another question"));
        }
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.ok(question));
    }

    @PostMapping({"/auth/login", "/employee/auth/login", "/admin/auth/login"})
    public ResponseEntity<ApiResponse<Map<String, Object>>> login(
            @RequestBody Map<String, String> body, HttpServletRequest req) {
        String identifier = body.getOrDefault("identifier", body.getOrDefault("email", "")).trim();
        String password = body.getOrDefault("password", "");
        String path = req.getRequestURI();
        boolean farmer = path.endsWith("/v1/auth/login");
        if (!farmerQuestion.consume(body.get("questionId"), body.get("mathAnswer"))) {
            return ResponseEntity.unprocessableEntity().body(ApiResponse.fail("Incorrect or expired answer"));
        }

        User user = userRepo.findByEmailIgnoreCase(identifier)
                .or(() -> userRepo.findByUsernameCodeIgnoreCase(identifier))
                .or(() -> userRepo.findByMobileNumber(identifier))
                .or(() -> farmer && identifier.matches("[6-9][0-9]{9}")
                        ? userRepo.findByMobileNumber("+91" + identifier)
                        : java.util.Optional.empty())
                .orElse(null);

        if (user == null || !"ACTIVE".equalsIgnoreCase(user.getStatus())) {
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

        boolean employee = path.contains("/employee/");
        boolean secureLogin=employee||(farmer&&(user.isMfaEnrolled()||user.isForcePasswordChange()));
        if (secureLogin) {
            if (employee && body.get("staffRole") != null && !user.getRole().equals(body.get("staffRole")))
                return ResponseEntity.status(403).body(ApiResponse.fail("Employee role mismatch", List.of("PORTAL_MISMATCH")));
            String otp = body.getOrDefault("otp", "");
            if (!user.isMfaEnrolled() && otp.isBlank()) {
                if (user.getMfaSecretEnc() == null) {
                    user.setMfaSecretEnc(totp.generateEncryptedSecret());
                    userRepo.save(user);
                }
                return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.ok("Set up authenticator",Map.of(
                        "setupKey",totp.enrollmentKey(user.getMfaSecretEnc()),"forcePasswordChange",user.isForcePasswordChange(),"mfaRequired",true)));
            }
            if (otp.isBlank())
                return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.ok("Authenticator required",Map.of("mfaRequired",true,"forcePasswordChange",user.isForcePasswordChange())));
            if (!totp.verifyCode(user.getMfaSecretEnc(),otp)) {
                recordFailure(user,req);
                return ResponseEntity.status(401).body(ApiResponse.fail("Invalid authenticator code",List.of("INVALID_OTP")));
            }
            if(user.isForcePasswordChange()){
                String next=body.getOrDefault("newPassword","");
                if(next.length()<12 || next.getBytes(java.nio.charset.StandardCharsets.UTF_8).length>72 || encoder.matches(next,user.getPasswordHash()))
                    return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.ok("Choose a new password",Map.of("mfaRequired",true,"forcePasswordChange",true)));
                user.setPasswordHash(encoder.encode(next));
                user.setForcePasswordChange(false);
                user.setPasswordChangedAt(LocalDateTime.now());
                user.setTempPasswordExpiresAt(null);
                user.setTokenVersion(user.getTokenVersion()+1);
            }
            if(!user.isMfaEnrolled()){
                user.setMfaEnrolled(true);
                user.setTokenVersion(user.getTokenVersion()+1);
            }
        }
        if (user.isForcePasswordChange()) {
            return ResponseEntity.status(403).body(ApiResponse.fail("Contact your administrator to change your password", List.of("PASSWORD_CHANGE_REQUIRED")));
        }
        user.setFailedAttempts(0);
        user.setLockedUntil(null);
        userRepo.save(user);

        String token = jwt.issueAccessToken(user, secureLogin);
        return ResponseEntity.ok(ApiResponse.ok("Login successful", Map.of(
                "token", token,
                "role", user.getRole(),
                // Existing email-only accounts can have no optional display code.
                "usernameCode", java.util.Objects.requireNonNullElse(user.getUsernameCode(), ""),
                "preferredLang", java.util.Objects.requireNonNullElse(user.getPreferredLang(), "en"),
                "forcePasswordChange", user.isForcePasswordChange(),
                "mfaRequired", false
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
        if(!encoder.matches(body.getOrDefault("password",""),user.getPasswordHash())||(user.isMfaEnrolled()&&!totp.verifyCode(user.getMfaSecretEnc(),body.get("otp")))){
            recordFailure(user,req);return ResponseEntity.status(403).body(ApiResponse.fail("Password or authenticator code incorrect"));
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

