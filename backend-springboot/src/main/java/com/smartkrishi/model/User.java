package com.smartkrishi.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "users")
public class User {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(unique = true, length = 160)
    private String email;
    @Column(name = "full_name", length = 160)
    private String fullName;
    @Column(name = "phone", length = 30)
    private String phone;
    @Column(unique = true, length = 20)
    private String mobileNumber;
    @Column(unique = true, length = 40)
    private String usernameCode;
    @Column(nullable = false)
    private String passwordHash;
    @Column(nullable = false, length = 40)
    private String role;
    @Column(nullable = false, length = 8)
    private String preferredLang = "en";

    // Security Enhancements (Menu Tab 9)
    private Boolean is2faRequiredOverride; // NULL inherits global policy
    @Column(length = 512)
    private String mfaSecretEnc;
    @Column(nullable = false)
    private boolean mfaEnrolled = false;
    @Column(nullable = false)
    private boolean require2faOnFirstLogin = true;
    @Column(nullable = false)
    private boolean forcePasswordChange = false;
    private LocalDateTime passwordChangedAt;
    private LocalDateTime tempPasswordExpiresAt;
    @Column(nullable = false)
    private int tokenVersion = 1;
    @Column(nullable = false)
    private int failedAttempts = 0;
    private LocalDateTime lockedUntil;

    @Column(nullable = false, length = 20)
    private String status = "ACTIVE";
    @Column(nullable = false)
    private boolean active = true;
    private Long createdByAdminId;
    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();
    private LocalDateTime updatedAt = LocalDateTime.now();

    public Long getId() { return id; }
    public String getEmail() { return email; }
    public void setEmail(String v) { this.email = v; }
    public String getFullName() { return fullName; }
    public void setFullName(String v) { this.fullName = v; }
    public String getPhone() { return phone; }
    public void setPhone(String v) { this.phone = v; }
    public String getMobileNumber() { return mobileNumber; }
    public void setMobileNumber(String v) { this.mobileNumber = v; }
    public String getUsernameCode() { return usernameCode; }
    public void setUsernameCode(String v) { this.usernameCode = v; }
    @com.fasterxml.jackson.annotation.JsonIgnore
    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String v) { this.passwordHash = v; }
    public String getRole() { return role; }
    public void setRole(String v) { this.role = v; }
    public String getPreferredLang() { return preferredLang; }
    public void setPreferredLang(String v) { this.preferredLang = v; }
    public Boolean getIs2faRequiredOverride() { return is2faRequiredOverride; }
    public void setIs2faRequiredOverride(Boolean v) { this.is2faRequiredOverride = v; }
    @com.fasterxml.jackson.annotation.JsonIgnore
    public String getMfaSecretEnc() { return mfaSecretEnc; }
    public void setMfaSecretEnc(String v) { this.mfaSecretEnc = v; }
    public boolean isMfaEnrolled() { return mfaEnrolled; }
    public void setMfaEnrolled(boolean v) { this.mfaEnrolled = v; }
    public boolean isRequire2faOnFirstLogin() { return require2faOnFirstLogin; }
    public void setRequire2faOnFirstLogin(boolean v) { this.require2faOnFirstLogin = v; }
    public boolean isForcePasswordChange() { return forcePasswordChange; }
    public void setForcePasswordChange(boolean v) { this.forcePasswordChange = v; }
    public LocalDateTime getPasswordChangedAt() { return passwordChangedAt; }
    public void setPasswordChangedAt(LocalDateTime v) { this.passwordChangedAt = v; }
    public LocalDateTime getTempPasswordExpiresAt() { return tempPasswordExpiresAt; }
    public void setTempPasswordExpiresAt(LocalDateTime v) { this.tempPasswordExpiresAt = v; }
    public int getTokenVersion() { return tokenVersion; }
    public void setTokenVersion(int v) { this.tokenVersion = v; }
    public int getFailedAttempts() { return failedAttempts; }
    public void setFailedAttempts(int v) { this.failedAttempts = v; }
    public LocalDateTime getLockedUntil() { return lockedUntil; }
    public void setLockedUntil(LocalDateTime v) { this.lockedUntil = v; }
    public String getStatus() { return status; }
    public void setStatus(String v) { this.status = v; }
    public boolean isActive() { return active; }
    public void setActive(boolean v) { this.active = v; }
    public Long getCreatedByAdminId() { return createdByAdminId; }
    public void setCreatedByAdminId(Long v) { this.createdByAdminId = v; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime v) { this.updatedAt = v; }
}
