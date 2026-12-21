package com.smartkrishi.model;
import jakarta.persistence.*;
import java.time.LocalDateTime;
@Entity @Table(name = "record_update_requests")
public class RecordUpdateRequest {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(nullable = false, unique = true, length = 32) private String auditCode;
    private Long farmerId;
    private String targetTable;
    private Long targetRecordId;
    private String fieldName;
    private String oldValue;
    private String requestedValue;
    private String reason;
    private String comments;
    @Column(columnDefinition="TEXT") private String proofUrl;
    private java.time.LocalDate recoveryDate;
    public java.time.LocalDate getRecoveryDate() { return recoveryDate; }
    private Long preVerifiedBy;
    public Long getPreVerifiedBy() { return preVerifiedBy; }
    public void setPreVerifiedBy(Long preVerifiedBy) { this.preVerifiedBy = preVerifiedBy; }
    private Long reviewedBy;
    private String reviewComment;
    private String status = "PENDING_REVIEW";
    @Version private int version = 1; // Optimistic lock prevents double-approval
    private LocalDateTime createdAt = LocalDateTime.now();
    public Long getId() { return id; }
    public String getAuditCode() { return auditCode; } public void setAuditCode(String v) { auditCode = v; }
    public Long getFarmerId() { return farmerId; } public void setFarmerId(Long v) { farmerId = v; }
    public String getTargetTable() { return targetTable; } public void setTargetTable(String v) { targetTable = v; }
    public Long getTargetRecordId() { return targetRecordId; } public void setTargetRecordId(Long v) { targetRecordId = v; }
    public String getFieldName() { return fieldName; } public void setFieldName(String v) { fieldName = v; }
    public String getOldValue() { return oldValue; } public void setOldValue(String v) { oldValue = v; }
    public String getRequestedValue() { return requestedValue; } public void setRequestedValue(String v) { requestedValue = v; }
    public String getReason() { return reason; } public void setReason(String v) { reason = v; }
    public String getStatus() { return status; } public void setStatus(String v) { status = v; }
    public Long getReviewedBy() { return reviewedBy; } public void setReviewedBy(Long v) { reviewedBy = v; }
    public String getReviewComment() { return reviewComment; } public void setReviewComment(String v) { reviewComment = v; }
    public int getVersion() { return version; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
