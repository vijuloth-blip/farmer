package com.smartkrishi.audit;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "audit_logs")
public class AuditLog {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long actorUserId;
    @Column(nullable = false, length = 40)
    private String actorRole;
    private String actorName;
    private Long targetUserId;

    @Column(nullable = false, length = 64)
    private String action;
    @Column(nullable = false, length = 64)
    private String entityType;
    @Column(nullable = false, length = 80)
    private String entityId;

    @Column(columnDefinition = "TEXT")
    private String oldStateJson;
    @Column(columnDefinition = "TEXT")
    private String newStateJson;
    @Column(length = 500)
    private String reason;
    @Column(nullable = false, length = 64)
    private String ipAddress;

    @Column(length = 64)
    private String prevHash;
    @Column(nullable = false, length = 64)
    private String rowHashSha256;
    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public Long getId() { return id; }
    public Long getActorUserId() { return actorUserId; }
    public void setActorUserId(Long v) { this.actorUserId = v; }
    public String getActorRole() { return actorRole; }
    public void setActorRole(String v) { this.actorRole = v; }
    public String getActorName() { return actorName; }
    public void setActorName(String v) { this.actorName = v; }
    public Long getTargetUserId() { return targetUserId; }
    public void setTargetUserId(Long v) { this.targetUserId = v; }
    public String getAction() { return action; }
    public void setAction(String v) { this.action = v; }
    public String getEntityType() { return entityType; }
    public void setEntityType(String v) { this.entityType = v; }
    public String getEntityId() { return entityId; }
    public void setEntityId(String v) { this.entityId = v; }
    public String getOldStateJson() { return oldStateJson; }
    public void setOldStateJson(String v) { this.oldStateJson = v; }
    public String getNewStateJson() { return newStateJson; }
    public void setNewStateJson(String v) { this.newStateJson = v; }
    public String getReason() { return reason; }
    public void setReason(String v) { this.reason = v; }
    public String getIpAddress() { return ipAddress; }
    public void setIpAddress(String v) { this.ipAddress = v; }
    public String getPrevHash() { return prevHash; }
    public void setPrevHash(String v) { this.prevHash = v; }
    public String getRowHashSha256() { return rowHashSha256; }
    public void setRowHashSha256(String v) { this.rowHashSha256 = v; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime v) { this.createdAt = v; }
}
