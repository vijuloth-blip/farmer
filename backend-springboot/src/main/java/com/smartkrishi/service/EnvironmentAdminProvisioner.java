package com.smartkrishi.service;

import com.smartkrishi.model.User;
import com.smartkrishi.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.Optional;

/** Creates only explicitly configured admin accounts; it never seeds farmer/demo records. */
@Component
@Order(0)
public class EnvironmentAdminProvisioner implements CommandLineRunner {
    private static final Logger log = LoggerFactory.getLogger(EnvironmentAdminProvisioner.class);

    private final UserRepository users;
    private final PasswordEncoder passwords;
    private final boolean enabled;
    private final String superAdminEmail;
    private final String superAdminPassword;
    private final String superAdminName;
    private final String superAdminPhone;
    private final String adminEmail;
    private final String adminPassword;
    private final String adminName;
    private final String adminPhone;

    public EnvironmentAdminProvisioner(UserRepository users, PasswordEncoder passwords,
            @Value("${smartkrishi.admin-bootstrap.enabled:false}") boolean enabled,
            @Value("${smartkrishi.admin-bootstrap.super-admin-email:}") String superAdminEmail,
            @Value("${smartkrishi.admin-bootstrap.super-admin-password:}") String superAdminPassword,
            @Value("${smartkrishi.admin-bootstrap.super-admin-name:}") String superAdminName,
            @Value("${smartkrishi.admin-bootstrap.super-admin-phone:}") String superAdminPhone,
            @Value("${smartkrishi.admin-bootstrap.admin-email:}") String adminEmail,
            @Value("${smartkrishi.admin-bootstrap.admin-password:}") String adminPassword,
            @Value("${smartkrishi.admin-bootstrap.admin-name:}") String adminName,
            @Value("${smartkrishi.admin-bootstrap.admin-phone:}") String adminPhone) {
        this.users = users;
        this.passwords = passwords;
        this.enabled = enabled;
        this.superAdminEmail = superAdminEmail;
        this.superAdminPassword = superAdminPassword;
        this.superAdminName = superAdminName;
        this.superAdminPhone = superAdminPhone;
        this.adminEmail = adminEmail;
        this.adminPassword = adminPassword;
        this.adminName = adminName;
        this.adminPhone = adminPhone;
    }

    @Override
    public void run(String... args) {
        if (!enabled) return;
        provision(superAdminEmail, superAdminPassword, superAdminName, superAdminPhone, "SUPER_ADMIN");
        provision(adminEmail, adminPassword, adminName, adminPhone, "ADMIN");
    }

    private void provision(String rawEmail, String rawPassword, String rawName, String rawPhone, String role) {
        String email = rawEmail == null ? "" : rawEmail.trim();
        String password = rawPassword == null ? "" : rawPassword;
        String name = rawName == null ? "" : rawName.trim();
        String phone = rawPhone == null ? "" : rawPhone.trim();
        if (email.isEmpty() && password.isEmpty() && name.isEmpty() && phone.isEmpty()) return;
        if (email.isEmpty() || password.length() < 12 || name.isEmpty() || phone.isEmpty()) {
            log.warn("Configured {} bootstrap was skipped: email, name, phone, and a password of at least 12 characters are required.", role);
            return;
        }

        Optional<User> existing = users.findByEmailIgnoreCase(email);
        if (existing.isPresent()) {
            if (!role.equalsIgnoreCase(existing.get().getRole())) {
                log.error("Configured {} email is already attached to a different account role; no account was changed.", role);
            }
            return;
        }

        User account = new User();
        account.setEmail(email);
        account.setFullName(name);
        account.setPhone(phone);
        account.setPasswordHash(passwords.encode(password));
        account.setRole(role);
        account.setStatus("ACTIVE");
        account.setActive(true);
        account.setIs2faRequiredOverride(false);
        account.setMfaEnrolled(false);
        account.setRequire2faOnFirstLogin(false);
        account.setForcePasswordChange(false);
        account.setPasswordChangedAt(LocalDateTime.now());
        users.save(account);
        log.info("Created the configured {} account from Render environment settings.", role);
    }
}
