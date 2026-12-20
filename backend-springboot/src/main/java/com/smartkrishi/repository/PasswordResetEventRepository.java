package com.smartkrishi.repository;
import com.smartkrishi.model.PasswordResetEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDateTime;
public interface PasswordResetEventRepository extends JpaRepository<PasswordResetEvent, Long> {
    long countByCreatedAtAfter(LocalDateTime since);
}
