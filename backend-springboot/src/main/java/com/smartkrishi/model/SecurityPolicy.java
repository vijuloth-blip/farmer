package com.smartkrishi.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "security_policies")
public class SecurityPolicy {
    @Id
    private Integer id = 1;
    private boolean globalStaff2fa = true;
    private boolean globalFarmer2fa = true;
    private int sessionTimeoutMin = 30;
    private int maxFailedLogins = 5;
    private int lockoutMin = 30;
    private int staffPwdRotationDays = 90;
    private boolean ipGuardEnabled = true;
    private boolean captchaEscalation = true;
    private boolean passkeyWebauthnEnabled = true;
    private boolean anomalyAlertsEnabled = true;
    private Long updatedBy;
    private LocalDateTime updatedAt = LocalDateTime.now();

    public Integer getId() { return id; }
    public boolean isGlobalStaff2fa() { return globalStaff2fa; }
    public void setGlobalStaff2fa(boolean v) { this.globalStaff2fa = v; }
    public boolean isGlobalFarmer2fa() { return globalFarmer2fa; }
    public void setGlobalFarmer2fa(boolean v) { this.globalFarmer2fa = v; }
    public int getSessionTimeoutMin() { return sessionTimeoutMin; }
    public void setSessionTimeoutMin(int v) { this.sessionTimeoutMin = v; }
    public int getMaxFailedLogins() { return maxFailedLogins; }
    public void setMaxFailedLogins(int v) { this.maxFailedLogins = v; }
    public int getLockoutMin() { return lockoutMin; }
    public void setLockoutMin(int v) { this.lockoutMin = v; }
    public int getStaffPwdRotationDays() { return staffPwdRotationDays; }
    public void setStaffPwdRotationDays(int v) { this.staffPwdRotationDays = v; }
    public boolean isIpGuardEnabled() { return ipGuardEnabled; }
    public void setIpGuardEnabled(boolean v) { this.ipGuardEnabled = v; }
    public boolean isCaptchaEscalation() { return captchaEscalation; }
    public void setCaptchaEscalation(boolean v) { this.captchaEscalation = v; }
    public boolean isPasskeyWebauthnEnabled() { return passkeyWebauthnEnabled; }
    public void setPasskeyWebauthnEnabled(boolean v) { this.passkeyWebauthnEnabled = v; }
    public boolean isAnomalyAlertsEnabled() { return anomalyAlertsEnabled; }
    public void setAnomalyAlertsEnabled(boolean v) { this.anomalyAlertsEnabled = v; }
    public Long getUpdatedBy() { return updatedBy; }
    public void setUpdatedBy(Long v) { this.updatedBy = v; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime v) { this.updatedAt = v; }
}
