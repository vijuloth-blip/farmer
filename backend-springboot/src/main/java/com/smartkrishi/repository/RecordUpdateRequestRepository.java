package com.smartkrishi.repository;
import com.smartkrishi.model.RecordUpdateRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface RecordUpdateRequestRepository extends JpaRepository<RecordUpdateRequest, Long> {
    List<RecordUpdateRequest> findByStatusOrderByCreatedAtDesc(String status);
    List<RecordUpdateRequest> findAllByOrderByCreatedAtDesc();
}
