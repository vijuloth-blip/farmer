package com.smartkrishi.repository;
import com.smartkrishi.model.UserSession;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import java.time.LocalDateTime;
import java.util.List;
public interface UserSessionRepository extends JpaRepository<UserSession, Long> {
    List<UserSession> findByUserIdAndRevokedAtIsNull(Long userId);
    List<UserSession> findByRevokedAtIsNull();
    @Modifying
    @Query("UPDATE UserSession s SET s.revokedAt = :now WHERE s.userId = :userId AND s.revokedAt IS NULL")
    int revokeAllForUser(Long userId, LocalDateTime now);
    @Modifying
    @Query("UPDATE UserSession s SET s.revokedAt = :now WHERE s.revokedAt IS NULL")
    int revokeAllGlobal(LocalDateTime now);
}
