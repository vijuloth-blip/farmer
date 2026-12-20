package com.smartkrishi.repository;
import com.smartkrishi.model.MandiPrice;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface MandiPriceRepository extends JpaRepository<MandiPrice, Long> {
    List<MandiPrice> findByCommodityIgnoreCaseOrderByPriceDateDesc(String commodity);
    List<MandiPrice> findTop100ByOrderByPriceDateDesc();
}
