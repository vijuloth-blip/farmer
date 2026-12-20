package com.smartkrishi.model;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
@Entity @Table(name = "mandi_prices")
public class MandiPrice {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    private String state = "Karnataka";
    private String district;
    private String mandiName;
    private String commodity;
    private String variety;
    private BigDecimal arrivalsQtl = BigDecimal.ZERO;
    private BigDecimal minPrice;
    private BigDecimal maxPrice;
    private BigDecimal modalPrice;
    private BigDecimal mspPrice;
    private BigDecimal trendDeltaPct = BigDecimal.ZERO;
    private LocalDate priceDate = LocalDate.now();
    private String dataSource = "DEMO_SAMPLE";
    public Long getId() { return id; }
    public String getDistrict() { return district; } public void setDistrict(String v) { district = v; }
    public String getMandiName() { return mandiName; } public void setMandiName(String v) { mandiName = v; }
    public String getCommodity() { return commodity; } public void setCommodity(String v) { commodity = v; }
    public BigDecimal getArrivalsQtl() { return arrivalsQtl; } public void setArrivalsQtl(BigDecimal v) { arrivalsQtl = v; }
    public BigDecimal getMinPrice() { return minPrice; } public void setMinPrice(BigDecimal v) { minPrice = v; }
    public BigDecimal getMaxPrice() { return maxPrice; } public void setMaxPrice(BigDecimal v) { maxPrice = v; }
    public BigDecimal getModalPrice() { return modalPrice; } public void setModalPrice(BigDecimal v) { modalPrice = v; }
    public BigDecimal getMspPrice() { return mspPrice; } public void setMspPrice(BigDecimal v) { mspPrice = v; }
    public LocalDate getPriceDate() { return priceDate; } public void setPriceDate(LocalDate v) { priceDate = v; }
    public String getDataSource() { return dataSource; } public void setDataSource(String v) { dataSource = v; }
}
