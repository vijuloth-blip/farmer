package com.smartkrishi.model;
import jakarta.persistence.*;
@Entity @Table(name = "employee_profiles")
public class EmployeeProfile {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(nullable = false, unique = true) private Long userId;
    @Column(nullable = false, unique = true, length = 40) private String empCode;
    @Column(nullable = false) private String fullName;
    @Column(nullable = false) private String roleTitle;
    private Long supervisorUserId;
    private String assignedDistrict;
    private String assignedBlock;
    private boolean active = true;
    public Long getId() { return id; }
    public Long getUserId() { return userId; } public void setUserId(Long v) { userId = v; }
    public String getEmpCode() { return empCode; } public void setEmpCode(String v) { empCode = v; }
    public String getFullName() { return fullName; } public void setFullName(String v) { fullName = v; }
    public String getRoleTitle() { return roleTitle; } public void setRoleTitle(String v) { roleTitle = v; }
    public String getAssignedDistrict() { return assignedDistrict; } public void setAssignedDistrict(String v) { assignedDistrict = v; }
    public String getAssignedBlock() { return assignedBlock; } public void setAssignedBlock(String v) { assignedBlock = v; }
    public boolean isActive() { return active; } public void setActive(boolean v) { active = v; }
}
