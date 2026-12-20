package com.smartkrishi.repository;
import com.smartkrishi.model.PastProblem;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface PastProblemRepository extends JpaRepository<PastProblem, Long> {
    List<PastProblem> findByFarmerIdOrderByYearDesc(Long farmerId);
}
