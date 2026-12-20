package com.smartkrishi;

import com.smartkrishi.audit.AuditLogService;
import com.smartkrishi.config.JwtService;
import com.smartkrishi.controller.AuthController;
import com.smartkrishi.model.User;
import com.smartkrishi.repository.UserRepository;
import com.smartkrishi.service.AdminSecurityService;
import com.smartkrishi.service.TotpService;
import com.smartkrishi.service.FarmerLoginQuestion;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.crypto.password.PasswordEncoder;
import java.util.Map;
import java.util.Optional;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AuthFlowTest {
    private final UserRepository users = mock(UserRepository.class);
    private final PasswordEncoder passwords = mock(PasswordEncoder.class);
    private final JwtService jwt = mock(JwtService.class);
    private final AdminSecurityService security = mock(AdminSecurityService.class);
    private final TotpService totp = mock(TotpService.class);
    private final FarmerLoginQuestion question = mock(FarmerLoginQuestion.class);
    private final AuthController auth =
        new AuthController(users, passwords, jwt, security, mock(AuditLogService.class), totp, question);

    private User account(String role) {
        User u = new User();
        u.setRole(role);
        u.setUsernameCode("TEST-USER");
        u.setPasswordHash("test-hash");
        when(users.findByEmailIgnoreCase("test@example.test")).thenReturn(Optional.of(u));
        when(passwords.matches("test-passphrase", "test-hash")).thenReturn(true);
        when(jwt.issueAccessToken(any(User.class), anyBoolean())).thenReturn("test-token");
        return u;
    }

    @Test void adminDenialsHaveDistinctRecoveryActionsAndNeverIssueTokens() {
        var u = account("FARMER");
        var request = new MockHttpServletRequest("POST", "/api/v1/admin/auth/login");
        var body = Map.of("identifier", "test@example.test", "password", "test-passphrase",
            "questionId", "fixture", "mathAnswer", "3");
        when(question.consume("fixture", "3")).thenReturn(true);
        var wrongRole = auth.login(body, request);
        assertEquals(403, wrongRole.getStatusCode().value());
        assertEquals("Admin privileges required", wrongRole.getBody().message());
        assertEquals("PORTAL_MISMATCH", wrongRole.getBody().errors().getFirst());
        u.setRole("SUPER_ADMIN");
        u.setForcePasswordChange(true);
        u.setTempPasswordExpiresAt(java.time.LocalDateTime.now().minusHours(1));
        var expired = auth.login(body, request);
        assertEquals(403, expired.getStatusCode().value());
        assertEquals("Temporary password expired; request Admin reset", expired.getBody().message());
        assertEquals("TEMP_PASSWORD_EXPIRED", expired.getBody().errors().getFirst());
        u.setTempPasswordExpiresAt(java.time.LocalDateTime.now().plusHours(1));
        assertEquals("PASSWORD_CHANGE_REQUIRED", auth.login(body, request).getBody().errors().getFirst());
        u.setForcePasswordChange(false);
        u.setForcePasswordChange(false);
        when(jwt.issueAccessToken(any(User.class), anyBoolean())).thenReturn("test-token");
        assertEquals(200, auth.login(body, request).getStatusCode().value());
        assertEquals(403, auth.login(body, new MockHttpServletRequest("POST", "/api/v1/employee/auth/login")).getStatusCode().value());
        u.setLockedUntil(java.time.LocalDateTime.now().plusMinutes(5));
        assertEquals(423, auth.login(body, request).getStatusCode().value());
    }

    @Test void serverSuppliesTheRoleForAConfirmedSession() {
        assertEquals(401, auth.session(null).getStatusCode().value());
        User farmer = account("FARMER");
        assertEquals("FARMER", auth.session(farmer).getBody().data().get("role"));
    }

    @Test void farmerLoginDoesNotGrantAnAdminPortal() {
        account("FARMER");
        when(question.consume("fixture", "3")).thenReturn(true);
        var request = new MockHttpServletRequest("POST", "/api/v1/admin/auth/login");
        assertEquals(403, auth.login(Map.of("identifier", "test@example.test",
            "password", "test-passphrase", "questionId", "fixture", "mathAnswer", "3"), request).getStatusCode().value());
        verifyNoInteractions(jwt);
    }

    @Test void signInDoesNotRequireAuthenticatorEvenWhenMfaPolicyWouldRequireIt() {
        User u = account("FARMER");
        when(security.effective2fa(eq(u), any())).thenReturn(true);
        when(question.consume("fixture", "3")).thenReturn(true);
        var request = new MockHttpServletRequest("POST", "/api/v1/auth/login");
        assertEquals(200, auth.login(Map.of("identifier", "test@example.test",
            "password", "test-passphrase", "questionId", "fixture", "mathAnswer", "3"), request).getStatusCode().value());
        verify(jwt).issueAccessToken(u, false);
        verifyNoInteractions(totp);
    }

    @Test void enrolledAccountCanSignInWithPasswordWithoutAuthenticatorChallenge() {
        User u = account("FARMER");
        u.setMfaEnrolled(true);
        u.setMfaSecretEnc("encrypted-fixture");
        when(security.effective2fa(eq(u), any())).thenReturn(true);
        when(question.consume("fixture", "3")).thenReturn(true);
        var request = new MockHttpServletRequest("POST", "/api/v1/auth/login");
        var result = auth.login(Map.of("identifier", "test@example.test",
            "password", "test-passphrase", "questionId", "fixture", "mathAnswer", "3"), request);
        assertEquals(200, result.getStatusCode().value());
        assertEquals("test-token", result.getBody().data().get("token"));
        verify(jwt).issueAccessToken(u, false);
        verifyNoInteractions(totp);
    }

    @Test void allThreePortalsRequireTheInteractionCheck() {
        for (String route : new String[]{"/auth/login", "/employee/auth/login", "/admin/auth/login"}) {
            var request = new MockHttpServletRequest("POST", "/api/v1" + route);
            assertEquals(422, auth.login(Map.of("identifier", "test@example.test",
                "password", "test-passphrase"), request).getStatusCode().value());
        }
        verifyNoInteractions(users, passwords, jwt, totp);
    }

}
