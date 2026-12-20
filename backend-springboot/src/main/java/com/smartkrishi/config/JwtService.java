package com.smartkrishi.config;

import com.smartkrishi.model.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Date;

@Service
public class JwtService {
    private final SecretKey key;
    private final long expiryMinutes;
    private final long stepUpMinutes;

    public JwtService(@Value("${smartkrishi.jwt.secret}") String secret,
                      @Value("${smartkrishi.jwt.expiry-minutes:480}") long expiryMinutes,
                      @Value("${smartkrishi.jwt.step-up-expiry-minutes:5}") long stepUpMinutes) {
        try {
            byte[] keyBytes = MessageDigest.getInstance("SHA-256").digest(secret.getBytes(StandardCharsets.UTF_8));
            this.key = Keys.hmacShaKeyFor(keyBytes);
            this.expiryMinutes = expiryMinutes;
            this.stepUpMinutes = stepUpMinutes;
        } catch (Exception e) {
            throw new IllegalStateException("JWT key init failed", e);
        }
    }

    public String issueAccessToken(User user, boolean stepUpVerified) {
        Instant now = Instant.now();
        var builder = Jwts.builder()
                .subject(String.valueOf(user.getId()))
                .claim("role", user.getRole())
                .claim("tv", user.getTokenVersion())
                .claim("fpc", user.isForcePasswordChange())
                .claim("code", user.getUsernameCode())
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(expiryMinutes, ChronoUnit.MINUTES)));
        if (stepUpVerified) {
            builder.claim("stepUpExp", now.plus(stepUpMinutes, ChronoUnit.MINUTES).getEpochSecond());
        }
        return builder.signWith(key).compact();
    }

    public Claims parseClaims(String token) {
        return Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload();
    }
}
