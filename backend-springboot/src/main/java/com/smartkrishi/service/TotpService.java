package com.smartkrishi.service;

import com.smartkrishi.common.CryptoService;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.ByteBuffer;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;

/**
 * Generates encrypted TOTP secrets and verifies 6-digit RFC 6238 time-based OTP codes.
 */
@Service
public class TotpService {
    private static final String BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    private final SecureRandom random = new SecureRandom();
    private final CryptoService crypto;

    public TotpService(CryptoService crypto) {
        this.crypto = crypto;
    }

    public String generateEncryptedSecret() {
        StringBuilder sb = new StringBuilder(32);
        for (int i = 0; i < 32; i++) sb.append(BASE32.charAt(random.nextInt(BASE32.length())));
        return crypto.encryptSecret(sb.toString());
    }

    public String enrollmentKey(String encryptedSecret) { return crypto.decryptSecret(encryptedSecret); }

    public boolean verifyCode(String encryptedSecret, String code) {
        if (encryptedSecret == null || code == null || !code.matches("\\d{6}")) return false;
        String base32Secret = crypto.decryptSecret(encryptedSecret);
        byte[] key = decodeBase32(base32Secret);
        long window = Instant.now().getEpochSecond() / 30L;
        for (long delta = -1; delta <= 1; delta++) {
            if (generateTotp(key, window + delta).equals(code)) return true;
        }
        return false;
    }

    private String generateTotp(byte[] key, long counter) {
        try {
            byte[] data = ByteBuffer.allocate(8).putLong(counter).array();
            Mac mac = Mac.getInstance("HmacSHA1");
            mac.init(new SecretKeySpec(key, "HmacSHA1"));
            byte[] hash = mac.doFinal(data);
            int offset = hash[hash.length - 1] & 0x0F;
            int binary = ((hash[offset] & 0x7F) << 24)
                    | ((hash[offset + 1] & 0xFF) << 16)
                    | ((hash[offset + 2] & 0xFF) << 8)
                    | (hash[offset + 3] & 0xFF);
            return String.format("%06d", binary % 1_000_000);
        } catch (Exception e) {
            throw new IllegalStateException("TOTP calculation failed", e);
        }
    }

    private byte[] decodeBase32(String input) {
        String clean = input.replaceAll("[^A-Z2-7]", "");
        byte[] out = new byte[(clean.length() * 5) / 8];
        int buffer = 0, bitsLeft = 0, count = 0;
        for (char c : clean.toCharArray()) {
            buffer = (buffer << 5) | BASE32.indexOf(c);
            bitsLeft += 5;
            if (bitsLeft >= 8) {
                out[count++] = (byte) ((buffer >> (bitsLeft - 8)) & 0xFF);
                bitsLeft -= 8;
            }
        }
        return out;
    }
}
