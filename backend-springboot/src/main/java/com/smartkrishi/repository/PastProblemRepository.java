package com.smartkrishi.repository;
import com.smartkrishi.model.PastProblem;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface PastProblemRepository extends JpaRepository<PastProblem, Long> {
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select p from PastProblem p where p.id=:id")
    java.util.Optional<PastProblem> findForUpdate(@org.springframework.data.repository.query.Param("id") Long id);
    List<PastProblem> findByFarmerIdOrderByYearDesc(Long farmerId);
}
