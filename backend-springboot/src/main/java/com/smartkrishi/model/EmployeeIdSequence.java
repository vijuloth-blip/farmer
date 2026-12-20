package com.smartkrishi.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "employee_id_sequences")
public class EmployeeIdSequence {
    @Id
    @Column(length = 10)
    private String districtCode;
    @Column(nullable = false)
    private int nextSeq = 1;
    private LocalDateTime updatedAt = LocalDateTime.now();

    public EmployeeIdSequence() {}
    public EmployeeIdSequence(String districtCode, int nextSeq) {
        this.districtCode = districtCode;
        this.nextSeq = nextSeq;
    }
    public String getDistrictCode() { return districtCode; }
    public int getNextSeq() { return nextSeq; }
    public void setNextSeq(int v) { this.nextSeq = v; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime v) { this.updatedAt = v; }
}
