package com.smartkrishi.repository;
import com.smartkrishi.model.PresentRequirement;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.List;
public interface PresentRequirementRepository extends JpaRepository<PresentRequirement, Long> {
    List<PresentRequirement> findByFarmerIdOrderByCreatedAtDesc(Long farmerId);
    @Query("SELECT r.status, COUNT(r) FROM PresentRequirement r WHERE r.farmerId = :farmerId GROUP BY r.status")
    List<Object[]> countGroupedByStatus(Long farmerId);
}
