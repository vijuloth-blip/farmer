package com.smartkrishi.common;

import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;

/**
 * Cryptographically secure temporary password generation and SHA-256 digests for opaque tokens.
 */
@Service
public class CryptoService {
    private static final String UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    private static final String LOWER = "abcdefghijkmnopqrstuvwxyz";
    private static final String DIGITS = "23456789";
    private static final String SYMBOLS = "@#$%&*!?";
    private static final String ALL = UPPER + LOWER + DIGITS + SYMBOLS;

    private final SecureRandom random = new SecureRandom();
    public CryptoService() {}

    /** Generates a 14-character cryptographically secure temporary password guaranteed to mix classes. */
    public String generateTempPassword(int length) {
        int n = Math.max(12, Math.min(20, length));
        char[] out = new char[n];
        out[0] = UPPER.charAt(random.nextInt(UPPER.length()));
        out[1] = LOWER.charAt(random.nextInt(LOWER.length()));
        out[2] = DIGITS.charAt(random.nextInt(DIGITS.length()));
        out[3] = SYMBOLS.charAt(random.nextInt(SYMBOLS.length()));
        for (int i = 4; i < n; i++) {
            out[i] = ALL.charAt(random.nextInt(ALL.length()));
        }
        // Fisher-Yates shuffle
        for (int i = n - 1; i > 0; i--) {
            int j = random.nextInt(i + 1);
            char tmp = out[i]; out[i] = out[j]; out[j] = tmp;
        }
        return new String(out);
    }

    public String sha256Hex(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(input.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder(64);
            for (byte b : digest) sb.append(String.format("%02x", b));
            return sb.toString();
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 failed", e);
        }
    }

}
