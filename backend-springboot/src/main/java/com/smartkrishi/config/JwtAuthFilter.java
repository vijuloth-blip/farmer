package com.smartkrishi.config;

import com.smartkrishi.model.User;
import com.smartkrishi.repository.UserRepository;
import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

/**
 * Validates JWT signature AND verifies token_version against the DB so password resets,
 * account suspensions, and Revoke All Sessions kill old JWTs immediately with HTTP 401.
 */
@Component
public class JwtAuthFilter extends OncePerRequestFilter {
    private final JwtService jwtService;
    private final UserRepository userRepo;

    public JwtAuthFilter(JwtService jwtService, UserRepository userRepo) {
        this.jwtService = jwtService;
        this.userRepo = userRepo;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        String header = req.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            try {
                Claims claims = jwtService.parseClaims(header.substring(7));
                Long userId = Long.parseLong(claims.getSubject());
                Integer tokenVersion = claims.get("tv", Integer.class);

                User user = userRepo.findById(userId).orElse(null);
                if (user != null
                        && "ACTIVE".equalsIgnoreCase(user.getStatus())
                        && (!com.smartkrishi.common.RoleHierarchy.STAFF_ROLES.contains(user.getRole()) || (user.isMfaEnrolled() && !user.isForcePasswordChange() && claims.get("stepUpExp") != null))
                        && (!"FARMER".equals(user.getRole()) || (!user.isForcePasswordChange() && (!user.isMfaEnrolled() || claims.get("stepUpExp")!=null)))
                        && tokenVersion != null
                        && tokenVersion == user.getTokenVersion()) {
                    var auth = new UsernamePasswordAuthenticationToken(
                            user, claims, List.of(new SimpleGrantedAuthority("ROLE_" + user.getRole()))
                    );
                    SecurityContextHolder.getContext().setAuthentication(auth);
                } else {
                    res.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                    res.setContentType("application/json");
                    res.getWriter().write("{\"success\":false,\"message\":\"Session revoked or expired\"}");
                    return;
                }
            } catch (Exception ignored) {
                SecurityContextHolder.clearContext();
            }
        }
        chain.doFilter(req, res);
    }
}
