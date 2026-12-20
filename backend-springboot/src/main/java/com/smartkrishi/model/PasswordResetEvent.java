package com.smartkrishi.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "password_reset_events")
public class PasswordResetEvent {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false)
    private Long targetUserId;
    private Long initiatedBy;
    @Column(nullable = false, length = 24)
    private String mode; // OTP_LINK | TEMP_PWD | SELF_SERVICE
    @Column(nullable = false, length = 500)
    private String reason;
    private String tokenHash;
    private LocalDateTime expiresAt;
    private LocalDateTime usedAt;
    private LocalDateTime createdAt = LocalDateTime.now();

    public Long getId() { return id; }
    public Long getTargetUserId() { return targetUserId; }
    public void setTargetUserId(Long v) { this.targetUserId = v; }
    public Long getInitiatedBy() { return initiatedBy; }
    public void setInitiatedBy(Long v) { this.initiatedBy = v; }
    public String getMode() { return mode; }
    public void setMode(String v) { this.mode = v; }
    public String getReason() { return reason; }
    public void setReason(String v) { this.reason = v; }
    public String getTokenHash() { return tokenHash; }
    public void setTokenHash(String v) { this.tokenHash = v; }
    public LocalDateTime getExpiresAt() { return expiresAt; }
    public void setExpiresAt(LocalDateTime v) { this.expiresAt = v; }
    public LocalDateTime getUsedAt() { return usedAt; }
    public void setUsedAt(LocalDateTime v) { this.usedAt = v; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
