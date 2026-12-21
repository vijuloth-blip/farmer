package com.smartkrishi.service;

import com.smartkrishi.audit.AuditLogService;
import com.smartkrishi.common.CryptoService;
import com.smartkrishi.common.RoleHierarchy;
import com.smartkrishi.model.*;
import com.smartkrishi.repository.*;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;

/**
 * Core service for Menu Tab 9 (/admin/security):
 * - Global Staff & Farmer 2FA policy toggles (policy metadata does not block password sign-in)
 * - Per-user 2FA override (is_2fa_required_override preserving global policy defaults)
 * - Admin password resets with token_version++ immediate JWT invalidation & reason audit
 * - Admin-only new Employee ID (EMP-{DIST}-{SEQ}) + CSPRNG temp password (12-14 chars, shown ONCE)
 * - Strict RBAC Privilege Guard (actor_rank > target_rank)
 * - Revoke All Sessions & Hardening Policies
 */
@Service
public class AdminSecurityService {
    private final UserRepository userRepo;
    private final EmployeeProfileRepository empRepo;
    private final EmployeeIdSequenceRepository seqRepo;
    private final SecurityPolicyRepository policyRepo;
    private final UserSessionRepository sessionRepo;
    private final PasswordResetEventRepository resetRepo;
    private final SecurityThreatEventRepository threatRepo;
    private final PasswordEncoder passwordEncoder;
    private final CryptoService crypto;
    private final AuditLogService audit;
    private final JdbcTemplate db;

    public AdminSecurityService(UserRepository userRepo, EmployeeProfileRepository empRepo,
                                EmployeeIdSequenceRepository seqRepo, SecurityPolicyRepository policyRepo,
                                UserSessionRepository sessionRepo, PasswordResetEventRepository resetRepo,
                                SecurityThreatEventRepository threatRepo, PasswordEncoder passwordEncoder,
                                CryptoService crypto, AuditLogService audit, JdbcTemplate db) {
        this.userRepo = userRepo;
        this.empRepo = empRepo;
        this.seqRepo = seqRepo;
        this.policyRepo = policyRepo;
        this.sessionRepo = sessionRepo;
        this.resetRepo = resetRepo;
        this.threatRepo = threatRepo;
        this.passwordEncoder = passwordEncoder;
        this.crypto = crypto;
        this.audit = audit;
        this.db = db;
    }

    public SecurityPolicy getPolicy() {
        return policyRepo.findById(1).orElseGet(() -> policyRepo.save(new SecurityPolicy()));
    }

    public boolean effective2fa(User user, SecurityPolicy policy) {
        if (user.getIs2faRequiredOverride() != null) {
            return user.getIs2faRequiredOverride();
        }
        return RoleHierarchy.isFarmer(user.getRole())
                ? policy.isGlobalFarmer2fa()
                : policy.isGlobalStaff2fa();
    }

    /** Strictly binds role pills to SQL WHERE role IN (...) queries. */
    public Page<User> listUsersByFilter(String roleFilter, Pageable pageable) {
        String f = roleFilter == null ? "all" : roleFilter.toLowerCase();
        return switch (f) {
            case "employee", "employees", "staff" -> userRepo.findByRoleIn(RoleHierarchy.STAFF_ROLES, pageable);
            case "farmer", "farmers" -> userRepo.findByRoleIn(List.of("FARMER"), pageable);
            default -> userRepo.findAll(pageable);
        };
    }

    @Transactional
    public SecurityPolicy updateGlobalPolicy(User actor, Map<String, Object> patch, String reason, String ip) {
        if (!RoleHierarchy.isSuperAdmin(actor.getRole())) {
            throw new SecurityException("Only Super Admin may modify global security policies");
        }
        SecurityPolicy p = getPolicy();
        if (reason == null || reason.isBlank()) {
            throw new IllegalArgumentException("Mandatory audit reason is required for global security changes");
        }
        String oldJson = "{\"globalStaff2fa\":" + p.isGlobalStaff2fa() + ",\"globalFarmer2fa\":" + p.isGlobalFarmer2fa() + "}";
        if (patch.containsKey("globalStaff2fa")) p.setGlobalStaff2fa(Boolean.TRUE.equals(patch.get("globalStaff2fa")));
        if (patch.containsKey("globalFarmer2fa")) p.setGlobalFarmer2fa(Boolean.TRUE.equals(patch.get("globalFarmer2fa")));
        if (patch.containsKey("sessionTimeoutMin")) p.setSessionTimeoutMin(((Number) patch.get("sessionTimeoutMin")).intValue());
        if (patch.containsKey("maxFailedLogins")) p.setMaxFailedLogins(((Number) patch.get("maxFailedLogins")).intValue());
        if (patch.containsKey("ipGuardEnabled")) p.setIpGuardEnabled(Boolean.TRUE.equals(patch.get("ipGuardEnabled")));
        if (patch.containsKey("passkeyWebauthnEnabled")) p.setPasskeyWebauthnEnabled(Boolean.TRUE.equals(patch.get("passkeyWebauthnEnabled")));
        if (patch.containsKey("anomalyAlertsEnabled")) p.setAnomalyAlertsEnabled(Boolean.TRUE.equals(patch.get("anomalyAlertsEnabled")));
        p.setUpdatedBy(actor.getId());
        p.setUpdatedAt(LocalDateTime.now());
        policyRepo.save(p);

        String newJson = "{\"globalStaff2fa\":" + p.isGlobalStaff2fa() + ",\"globalFarmer2fa\":" + p.isGlobalFarmer2fa() + "}";
        audit.append(actor.getId(), actor.getRole(), actor.getUsernameCode(), null,
                "UPDATE_GLOBAL_SECURITY", "SECURITY_POLICY", "1", oldJson, newJson, reason, ip);
        return p;
    }

    @Transactional
    public User toggleUser2fa(User actor, Long targetUserId, Boolean overrideValue, String reason, String ip) {
        User target = userRepo.findById(targetUserId).orElseThrow(() -> new IllegalArgumentException("User not found"));
        if (!RoleHierarchy.canManageUser(actor.getRole(), target.getRole())) {
            throw new SecurityException("Privilege Guard: cannot modify 2FA of equal or higher-ranked role (" + target.getRole() + ")");
        }
        if (reason == null || reason.isBlank()) {
            throw new IllegalArgumentException("Mandatory audit reason is required");
        }
        Boolean oldVal = target.getIs2faRequiredOverride();
        target.setIs2faRequiredOverride(overrideValue);
        target.setUpdatedAt(LocalDateTime.now());
        userRepo.save(target);

        audit.append(actor.getId(), actor.getRole(), actor.getUsernameCode(), target.getId(),
                "TOGGLE_2FA", "USER", String.valueOf(target.getId()),
                "{\"override\":" + oldVal + "}", "{\"override\":" + overrideValue + "}", reason, ip);
        return target;
    }

    @Transactional
    public Map<String, Object> resetPassword(User actor, Long targetUserId, String reason, String ip) {
        User target = userRepo.findById(targetUserId).orElseThrow(() -> new IllegalArgumentException("User not found"));
        if (!RoleHierarchy.canManageUser(actor.getRole(), target.getRole())) {
            throw new SecurityException("Privilege Guard: cannot reset password of " + target.getRole());
        }
        if (reason == null || reason.isBlank()) {
            throw new IllegalArgumentException("Mandatory reason note is required for password reset");
        }
        // Password reset uses a one-time temporary password. No OTP or email-link flow exists.
        String useMode = "TEMP_PWD";
        LocalDateTime now = LocalDateTime.now();

        // Increment token_version & revoke active sessions immediately
        target.setTokenVersion(target.getTokenVersion() + 1);
        target.setForcePasswordChange(true);
        target.setUpdatedAt(now);
        sessionRepo.revokeAllForUser(target.getId(), now);

        String oneTimeSecret;
        if ("TEMP_PWD".equals(useMode)) {
            oneTimeSecret = crypto.generateTempPassword(14);
            target.setPasswordHash(passwordEncoder.encode(oneTimeSecret));
            target.setTempPasswordExpiresAt(now.plusHours(24));
        } else {
            oneTimeSecret = crypto.generateTempPassword(12); // Simulated one-time reset token; send via SMS/email adapter
            target.setTempPasswordExpiresAt(now.plusMinutes(30));
        }
        userRepo.save(target);

        PasswordResetEvent evt = new PasswordResetEvent();
        evt.setTargetUserId(target.getId());
        evt.setInitiatedBy(actor.getId());
        evt.setMode(useMode);
        evt.setReason(reason);
        evt.setTokenHash(crypto.sha256Hex(oneTimeSecret));
        evt.setExpiresAt(target.getTempPasswordExpiresAt());
        resetRepo.save(evt);

        audit.append(actor.getId(), actor.getRole(), actor.getUsernameCode(), target.getId(),
                "RESET_PWD", "USER", target.getUsernameCode(),
                "{\"tokenVersion\":" + (target.getTokenVersion() - 1) + "}",
                "{\"tokenVersion\":" + target.getTokenVersion() + ",\"mode\":\"" + useMode + "\"}",
                reason, ip);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("targetUserId", target.getId());
        result.put("usernameCode", target.getUsernameCode());
        result.put("mode", useMode);
        result.put("forcePasswordChange", true);
        result.put("tokenVersion", target.getTokenVersion());
        result.put("expiresAt", target.getTempPasswordExpiresAt().toString());
        if ("TEMP_PWD".equals(useMode)) {
            // Returned EXACTLY ONCE in HTTP response — never persisted in plaintext
            result.put("oneTimeTempPassword", oneTimeSecret);
        }
        return result;
    }

    public String previewNextEmployeeId(String districtCode) {
        String code = (districtCode == null || districtCode.isBlank()) ? "DVG" : districtCode.toUpperCase();
        int next = seqRepo.findById(code).map(EmployeeIdSequence::getNextSeq).orElse(49);
        return String.format("EMP-%s-%03d", code, next);
    }

    @Transactional
    public Map<String, Object> createEmployeeCredentials(User actor, String fullName, String role,
                                                         String districtCode, String blockName,
                                                         String email, String mobile,
                                                         boolean require2fa, boolean forcePwdChange, String ip) {
        fullName = fullName == null ? "" : fullName.strip();
        blockName = blockName == null ? "" : blockName.strip();
        role = role == null ? "" : role.strip().toUpperCase();
        if (fullName.isBlank() || fullName.length() > 100 || blockName.isBlank() || blockName.length() > 80)
            throw new IllegalArgumentException("Enter a valid employee name and assigned block");
        if (!RoleHierarchy.STAFF_ROLES.contains(role))
            throw new IllegalArgumentException("Select a supported employee role");
        email = email == null || email.isBlank() ? null : email.strip().toLowerCase(java.util.Locale.ROOT);
        if (email != null && (email.length() > 254 || !email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")))
            throw new IllegalArgumentException("Enter a valid employee email address");
        mobile = mobile == null ? null : mobile.replaceAll("[ ()-]", "");
        if (mobile != null && !mobile.isBlank()) {
            if (mobile.matches("[6-9]\\d{9}")) mobile = "+91" + mobile;
            if (!mobile.matches("\\+91[6-9]\\d{9}")) throw new IllegalArgumentException("Enter a valid Indian mobile number");
        } else mobile = null;
        if (!RoleHierarchy.canManageUser(actor.getRole(), role)) {
            throw new SecurityException("Privilege Guard: cannot provision role " + role);
        }
        if (email != null) lockAccountKey("account-email:" + email);
        if (mobile != null) lockAccountKey("account-mobile:" + mobile);
        if (email != null && userRepo.findByEmailIgnoreCase(email).isPresent())
            throw new DataIntegrityViolationException("An account already uses this email address");
        if (mobile != null && (userRepo.findByMobileNumber(mobile).isPresent()
                || userRepo.findByMobileNumber(mobile.substring(3)).isPresent()
                || userRepo.findByMobileNumber(mobile.substring(1)).isPresent()))
            throw new DataIntegrityViolationException("An account already uses this mobile number");
        String code = (districtCode == null || districtCode.isBlank()) ? "DVG" : districtCode.strip().toUpperCase();
        if (!code.matches("[A-Z0-9]{2,8}")) throw new IllegalArgumentException("Enter a valid district code");
        lockAccountKey("employee-id-sequence:" + code);
        EmployeeIdSequence seq = seqRepo.findByDistrictCodeForUpdate(code)
                .orElseGet(() -> seqRepo.save(new EmployeeIdSequence(code, 49)));

        String empCode = String.format("EMP-%s-%03d", code, seq.getNextSeq());
        while (userRepo.existsByUsernameCodeIgnoreCase(empCode)) {
            seq.setNextSeq(seq.getNextSeq() + 1);
            empCode = String.format("EMP-%s-%03d", code, seq.getNextSeq());
        }
        seq.setNextSeq(seq.getNextSeq() + 1);
        seq.setUpdatedAt(LocalDateTime.now());
        seqRepo.save(seq);

        String tempPwd = crypto.generateTempPassword(14);
        User user = new User();
        user.setUsernameCode(empCode);
        user.setFullName(fullName);
        user.setEmail(email);
        user.setMobileNumber(mobile);
        user.setRole(role.toUpperCase());
        user.setPasswordHash(passwordEncoder.encode(tempPwd));
        user.setRequire2faOnFirstLogin(require2fa);
        user.setForcePasswordChange(forcePwdChange);
        user.setIs2faRequiredOverride(require2fa ? Boolean.TRUE : null);
        user.setTempPasswordExpiresAt(LocalDateTime.now().plusHours(24));
        user.setCreatedByAdminId(actor.getId());
        user.setStatus("ACTIVE");
        userRepo.save(user);

        EmployeeProfile profile = new EmployeeProfile();
        profile.setUserId(user.getId());
        profile.setEmpCode(empCode);
        profile.setFullName(fullName);
        profile.setRoleTitle(role);
        profile.setAssignedDistrict("DVG".equals(code) ? "Davangere" : code);
        profile.setAssignedBlock(blockName);
        empRepo.save(profile);

        audit.append(actor.getId(), actor.getRole(), actor.getUsernameCode(), user.getId(),
                "CREATE_STAFF", "EMPLOYEE", empCode, null,
                "{\"role\":\"" + role + "\",\"block\":\"" + blockName + "\",\"require2fa\":" + require2fa + "}",
                "Admin-provisioned employee onboarding", ip);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("employeeId", empCode);
        out.put("userId", user.getId());
        out.put("fullName", fullName);
        out.put("role", role);
        out.put("assignedBlock", blockName);
        out.put("oneTimeTempPassword", tempPwd); // DISPLAY ONCE — hashed in DB
        out.put("tempPasswordExpiresAt", user.getTempPasswordExpiresAt().toString());
        out.put("require2faOnFirstLogin", require2fa);
        out.put("forcePasswordChange", forcePwdChange);
        return out;
    }

    private void lockAccountKey(String key) {
        db.query("SELECT pg_advisory_xact_lock(hashtextextended(?, 1))", rs -> null, key);
    }

    @Transactional
    public int revokeAllSessions(User actor, String reason, String ip) {
        if (!RoleHierarchy.isSuperAdmin(actor.getRole())) {
            throw new SecurityException("Only Super Admin may trigger Revoke All Sessions");
        }
        int revoked = sessionRepo.revokeAllGlobal(LocalDateTime.now());
        // Bump token_version on all users so every outstanding JWT is immediately rejected (HTTP 401)
        userRepo.findAll().forEach(u -> {
            u.setTokenVersion(u.getTokenVersion() + 1);
            userRepo.save(u);
        });
        audit.append(actor.getId(), actor.getRole(), actor.getUsernameCode(), null,
                "REVOKE_ALL_SESSIONS", "SYSTEM", "GLOBAL", null,
                "{\"sessionsRevoked\":" + revoked + "}", reason, ip);
        return revoked;
    }
}
