package com.smartkrishi.model;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
@Entity @Table(name = "present_requirements")
public class PresentRequirement {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(nullable = false, unique = true, length = 32) private String reqCode;
    private Long farmerId;
    private Long plotId;
    private String category;
    private String title;
    private String quantity;
    private BigDecimal estCostInr = BigDecimal.ZERO;
    private String priority = "MEDIUM";
    private String status = "REQUESTED";
    private Long assignedOfficerId;
    private String depotName;
    private String notes;
    private LocalDateTime createdAt = LocalDateTime.now();
    public Long getId() { return id; }
    public String getReqCode() { return reqCode; } public void setReqCode(String v) { reqCode = v; }
    public Long getFarmerId() { return farmerId; } public void setFarmerId(Long v) { farmerId = v; }
    public Long getPlotId() { return plotId; } public void setPlotId(Long v) { plotId = v; }
    public String getCategory() { return category; } public void setCategory(String v) { category = v; }
    public String getTitle() { return title; } public void setTitle(String v) { title = v; }
    public String getQuantity() { return quantity; } public void setQuantity(String v) { quantity = v; }
    public BigDecimal getEstCostInr() { return estCostInr; } public void setEstCostInr(BigDecimal v) { estCostInr = v; }
    public String getPriority() { return priority; } public void setPriority(String v) { priority = v; }
    public String getStatus() { return status; } public void setStatus(String v) { status = v; }
    public Long getAssignedOfficerId() { return assignedOfficerId; } public void setAssignedOfficerId(Long v) { assignedOfficerId = v; }
    public String getNotes() { return notes; } public void setNotes(String v) { notes = v; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
