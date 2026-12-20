package com.smartkrishi.repository;
import com.smartkrishi.model.SecurityThreatEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface SecurityThreatEventRepository extends JpaRepository<SecurityThreatEvent, Long> {
    List<SecurityThreatEvent> findTop50ByOrderByCreatedAtDesc();
    long countByResolvedFalse();
    long countByEventType(String eventType);
}
