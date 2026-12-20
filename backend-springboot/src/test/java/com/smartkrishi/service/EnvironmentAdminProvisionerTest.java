package com.smartkrishi.service;

import com.smartkrishi.model.User;
import com.smartkrishi.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.*;

class EnvironmentAdminProvisionerTest {
    private final UserRepository users = mock(UserRepository.class);
    private final PasswordEncoder passwords = mock(PasswordEncoder.class);

    @Test void createsOnlyMissingConfiguredAdminAccounts() {
        when(users.findByEmailIgnoreCase(any())).thenReturn(Optional.empty());
        when(passwords.encode("long-enough-password")).thenReturn("encoded-password");
        var provisioner = new EnvironmentAdminProvisioner(users, passwords, true,
                "super@example.test", "long-enough-password", "Super Admin", "+919999999991",
                "admin@example.test", "long-enough-password", "Admin User", "+919999999992");

        provisioner.run();

        verify(users, times(2)).save(argThat(user -> user.getRole().matches("SUPER_ADMIN|ADMIN")
                && "encoded-password".equals(user.getPasswordHash())
                && user.getFullName() != null && user.getPhone() != null && user.isActive()
                && !user.isMfaEnrolled() && !user.isRequire2faOnFirstLogin()));
    }

    @Test void doesNotChangeExistingAccountsOrPromoteAnotherRole() {
        User farmer = new User();
        farmer.setRole("FARMER");
        when(users.findByEmailIgnoreCase("admin@example.test")).thenReturn(Optional.of(farmer));
        var provisioner = new EnvironmentAdminProvisioner(users, passwords, true,
                "", "", "", "", "admin@example.test", "long-enough-password", "Admin User", "+919999999992");

        provisioner.run();

        verify(users, never()).save(any());
        verifyNoInteractions(passwords);
    }

    @Test void skipsIncompleteEnvironmentCredentials() {
        var provisioner = new EnvironmentAdminProvisioner(users, passwords, true,
                "super@example.test", "", "", "", "", "", "", "");

        provisioner.run();

        verifyNoInteractions(users, passwords);
    }

    @Test void disabledBootstrapDoesNotReadOrWriteConfiguredCredentials() {
        var provisioner = new EnvironmentAdminProvisioner(users, passwords, false,
                "super@example.test", "long-enough-password", "Super Admin", "+919999999991",
                "admin@example.test", "long-enough-password", "Admin User", "+919999999992");

        provisioner.run();

        verifyNoInteractions(users, passwords);
    }
}
