package com.smartkrishi.repository;
import com.smartkrishi.model.FarmerProfile;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
public interface FarmerProfileRepository extends JpaRepository<FarmerProfile, Long> {
    Optional<FarmerProfile> findByUserId(Long userId);
    Page<FarmerProfile> findByDistrictIgnoreCase(String district, Pageable pageable);
    long countByKycStatus(String kycStatus);
}
