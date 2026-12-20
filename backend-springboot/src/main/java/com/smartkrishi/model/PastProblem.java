package com.smartkrishi.model;
import jakarta.persistence.*;
import java.math.BigDecimal;
@Entity @Table(name = "past_problems")
public class PastProblem {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    private Long farmerId;
    private String cropName;
    private String season;
    private int year;
    private String problemType;
    private String title;
    private String rootCause;
    private BigDecimal financialImpactInr = BigDecimal.ZERO;
    private BigDecimal recoveredInr = BigDecimal.ZERO;
    private String status = "PENDING_SETTLEMENT";
    private boolean locked = true;
    private boolean historicalEntry = true;
    public Long getId() { return id; }
    public Long getFarmerId() { return farmerId; } public void setFarmerId(Long v) { farmerId = v; }
    public String getCropName() { return cropName; } public void setCropName(String v) { cropName = v; }
    public String getSeason() { return season; } public void setSeason(String v) { season = v; }
    public int getYear() { return year; } public void setYear(int v) { year = v; }
    public String getProblemType() { return problemType; } public void setProblemType(String v) { problemType = v; }
    public String getTitle() { return title; } public void setTitle(String v) { title = v; }
    public BigDecimal getFinancialImpactInr() { return financialImpactInr; } public void setFinancialImpactInr(BigDecimal v) { financialImpactInr = v; }
    public BigDecimal getRecoveredInr() { return recoveredInr; } public void setRecoveredInr(BigDecimal v) { recoveredInr = v; }
    public String getStatus() { return status; } public void setStatus(String v) { status = v; }
    public boolean isLocked() { return locked; } public void setLocked(boolean v) { locked = v; }
}
