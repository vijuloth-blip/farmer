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
import java.time.Instant;
import java.util.List;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Validates JWT signature AND verifies token_version against the DB so password resets,
 * account suspensions, and Revoke All Sessions kill old JWTs immediately with HTTP 401.
 */
@Component
public class JwtAuthFilter extends OncePerRequestFilter {
    private record CachedUser(User user, long expiresAtMillis) {}
    private static final long READ_CACHE_MILLIS = 3_000;
    private final JwtService jwtService;
    private final UserRepository userRepo;
    private final ConcurrentHashMap<Long, CachedUser> readUserCache = new ConcurrentHashMap<>();

    public JwtAuthFilter(JwtService jwtService, UserRepository userRepo) {
        this.jwtService = jwtService;
        this.userRepo = userRepo;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        String header = req.getHeader("Authorization");
        Long authenticatedUserId = null;
        if (header != null && header.startsWith("Bearer ")) {
            try {
                Claims claims = jwtService.parseClaims(header.substring(7));
                Long userId = Long.parseLong(claims.getSubject());
                authenticatedUserId = userId;
                Integer tokenVersion = claims.get("tv", Integer.class);

                User user = currentUser(userId, req.getMethod());
                if (user != null
                        && user.isActive()
                        && "ACTIVE".equalsIgnoreCase(user.getStatus())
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
        try {
            chain.doFilter(req, res);
        } finally {
            if (authenticatedUserId != null && !"GET".equalsIgnoreCase(req.getMethod()))
                readUserCache.remove(authenticatedUserId);
        }
    }

    private User currentUser(Long userId, String method) {
        // Use the DB as the source of truth for writes. Short cache only reduces repeated Neon reads on page GETs.
        if (!"GET".equalsIgnoreCase(method)) {
            User current = userRepo.findById(userId).orElse(null);
            if (current != null) readUserCache.put(userId, new CachedUser(current, Instant.now().toEpochMilli() + READ_CACHE_MILLIS));
            return current;
        }
        long now = Instant.now().toEpochMilli();
        CachedUser cached = readUserCache.get(userId);
        if (cached != null && cached.expiresAtMillis() > now) return cached.user();
        User current = userRepo.findById(userId).orElse(null);
        if (current == null) readUserCache.remove(userId);
        else {
            if (readUserCache.size() > 10_000) readUserCache.clear();
            readUserCache.put(userId, new CachedUser(current, now + READ_CACHE_MILLIS));
        }
        return current;
    }
}
