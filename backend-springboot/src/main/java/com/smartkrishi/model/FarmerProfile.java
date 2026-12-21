package com.smartkrishi.model;
import jakarta.persistence.*;
import java.math.BigDecimal;
@Entity @Table(name = "farmer_profiles")
public class FarmerProfile {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(nullable = false, unique = true) private Long userId;
    @Column(nullable = false, unique = true, length = 40) private String farmerCode;
    private String agristackId;
    @Column(length = 4) private String aadhaarLast4;
    @Column(nullable = false) private String fullName;
    private String state = "Karnataka";
    private String district;
    private String taluk;
    private String village;
    private BigDecimal totalAcreage = BigDecimal.ZERO;
    private String soilType;
    private String bankName;
    @Column(length = 4) private String bankLast4;
    private boolean dbtEnabled;
    private String kycStatus = "PENDING_SCAN";
    private String rtcSurveyNo;
    public Long getId() { return id; }
    public Long getUserId() { return userId; } public void setUserId(Long v) { userId = v; }
    public String getFarmerCode() { return farmerCode; } public void setFarmerCode(String v) { farmerCode = v; }
    public String getAgristackId() { return agristackId; } public void setAgristackId(String v) { agristackId = v; }
    public String getAadhaarLast4() { return aadhaarLast4; } public void setAadhaarLast4(String v) { aadhaarLast4 = v; }
    public String getFullName() { return fullName; } public void setFullName(String v) { fullName = v; }
    public void setState(String v) { state = v; }
    public String getDistrict() { return district; } public void setDistrict(String v) { district = v; }
    public String getTaluk() { return taluk; } public void setTaluk(String v) { taluk = v; }
    public String getVillage() { return village; } public void setVillage(String v) { village = v; }
    public BigDecimal getTotalAcreage() { return totalAcreage; } public void setTotalAcreage(BigDecimal v) { totalAcreage = v; }
    public String getSoilType() { return soilType; } public void setSoilType(String v) { soilType = v; }
    public String getBankName() { return bankName; } public void setBankName(String v) { bankName = v; }
    public String getBankLast4() { return bankLast4; } public void setBankLast4(String v) { bankLast4 = v; }
    public String getKycStatus() { return kycStatus; } public void setKycStatus(String v) { kycStatus = v; }
    public String getRtcSurveyNo() { return rtcSurveyNo; } public void setRtcSurveyNo(String v) { rtcSurveyNo = v; }
}
