package com.smartkrishi.service;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;

/** Short-lived, single-use interaction check; not an identity factor. */
@Service
public class FarmerLoginQuestion {
    private static final int MAX_PENDING = 2048;
    private static final long VALID_SECONDS = 180;
    private final SecureRandom random = new SecureRandom();
    private final Map<String, Pending> pending = new HashMap<>();
    private final Clock clock;

    public FarmerLoginQuestion() { this(Clock.systemUTC()); }
    FarmerLoginQuestion(Clock clock) { this.clock = clock; }

    public record Question(String id, int left, int right) {}
    private record Pending(int expected, Instant expiresAt) {}

    public synchronized Question issue() {
        Instant now = clock.instant();
        pending.values().removeIf(q -> !q.expiresAt().isAfter(now));
        if (pending.size() >= MAX_PENDING) return null;
        int left = random.nextInt(9) + 1;
        int right = random.nextInt(9) + 1;
        String id = UUID.randomUUID().toString();
        pending.put(id, new Pending(left + right, now.plusSeconds(VALID_SECONDS)));
        return new Question(id, left, right);
    }

    public synchronized boolean consume(String id, String answer) {
        if (id == null || id.length() != 36) return false;
        Pending q = pending.remove(id);
        return q != null && q.expiresAt().isAfter(clock.instant()) &&
            Integer.toString(q.expected()).equals(answer == null ? "" : answer.trim());
    }
}
