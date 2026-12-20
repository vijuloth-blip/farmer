package com.smartkrishi.model;
import jakarta.persistence.*;
import java.time.LocalDateTime;
@Entity @Table(name = "security_threat_events")
public class SecurityThreatEvent {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    private Long userId;
    @Column(nullable = false, length = 40) private String eventType;
    @Column(nullable = false, length = 64) private String ipMasked;
    @Column(columnDefinition = "TEXT") private String detailsJson;
    private boolean resolved = false;
    private LocalDateTime createdAt = LocalDateTime.now();
    public Long getId() { return id; }
    public Long getUserId() { return userId; } public void setUserId(Long v) { userId = v; }
    public String getEventType() { return eventType; } public void setEventType(String v) { eventType = v; }
    public String getIpMasked() { return ipMasked; } public void setIpMasked(String v) { ipMasked = v; }
    public String getDetailsJson() { return detailsJson; } public void setDetailsJson(String v) { detailsJson = v; }
    public boolean isResolved() { return resolved; } public void setResolved(boolean v) { resolved = v; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
