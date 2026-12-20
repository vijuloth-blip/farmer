package com.smartkrishi.repository;
import com.smartkrishi.model.EmployeeIdSequence;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import java.util.Optional;
public interface EmployeeIdSequenceRepository extends JpaRepository<EmployeeIdSequence, String> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT e FROM EmployeeIdSequence e WHERE e.districtCode = :code")
    Optional<EmployeeIdSequence> findByDistrictCodeForUpdate(String code);
}
