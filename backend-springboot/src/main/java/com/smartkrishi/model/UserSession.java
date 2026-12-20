package com.smartkrishi.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "user_sessions")
public class UserSession {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false)
    private Long userId;
    @Column(nullable = false, length = 140)
    private String deviceLabel;
    @Column(nullable = false, length = 64)
    private String ipAddress;
    private String userAgent;
    @Column(nullable = false)
    private int tokenVerIssue;
    private LocalDateTime lastActiveAt = LocalDateTime.now();
    private LocalDateTime expiresAt;
    private LocalDateTime revokedAt;

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public void setUserId(Long v) { this.userId = v; }
    public String getDeviceLabel() { return deviceLabel; }
    public void setDeviceLabel(String v) { this.deviceLabel = v; }
    public String getIpAddress() { return ipAddress; }
    public void setIpAddress(String v) { this.ipAddress = v; }
    public String getUserAgent() { return userAgent; }
    public void setUserAgent(String v) { this.userAgent = v; }
    public int getTokenVerIssue() { return tokenVerIssue; }
    public void setTokenVerIssue(int v) { this.tokenVerIssue = v; }
    public LocalDateTime getLastActiveAt() { return lastActiveAt; }
    public void setLastActiveAt(LocalDateTime v) { this.lastActiveAt = v; }
    public LocalDateTime getExpiresAt() { return expiresAt; }
    public void setExpiresAt(LocalDateTime v) { this.expiresAt = v; }
    public LocalDateTime getRevokedAt() { return revokedAt; }
    public void setRevokedAt(LocalDateTime v) { this.revokedAt = v; }
}
