package com.smartkrishi.app.data.repository

import com.smartkrishi.app.data.model.*
import com.smartkrishi.app.util.Formatters

class SmartKrishiRepository {
    var policy = SecurityPolicyDto()
    var nextEmpSeq = 49

    val users = mutableListOf(
        UserSummary(1, "SUP-DVG-000", "S. Deshmukh", "SUPER_ADMIN", is2faRequiredOverride = true, blockName = "All Blocks"),
        UserSummary(2, "ADM-DVG-001", "A. Kulkarni", "DISTRICT_ADMIN", is2faRequiredOverride = true, blockName = "Davangere (6 Blocks)"),
        UserSummary(3, "EMP-DVG-042", "Dr. S. Patil", "FIELD_OFFICER", is2faRequiredOverride = true, blockName = "Dvg Rural & Harihar"),
        UserSummary(4, "EMP-DVG-019", "M. Gowda", "MANDI_OPERATOR", is2faRequiredOverride = true, blockName = "Davangere APMC"),
        UserSummary(5, "EMP-DVG-031", "R. Naik", "AGRONOMIST", is2faRequiredOverride = true, blockName = "Honnali & Channagiri"),
        UserSummary(6, "SK-KA-2024-892", "Venkatesh Naik", "FARMER", is2faRequiredOverride = true, blockName = "Malebennur"),
        UserSummary(7, "SK-KA-2024-914", "Savitha Devi", "FARMER", is2faRequiredOverride = false, status = "PENDING", blockName = "Malebennur"),
        UserSummary(8, "SK-KA-2023-412", "Ramesh Gowda", "FARMER", is2faRequiredOverride = true, blockName = "Honnali")
    )

    val plots = listOf(
        PlotUi(1, "Field 1", "Sona Masuri Paddy", 6.5, "GROWING", 68, "Optimal", 6.4, 62, "Top-dress Urea"),
        PlotUi(2, "Field 2", "Hybrid Maize", 4.0, "GROWING", 35, "Irrigate Soon", 6.8, 41, "Drip irrigation tomorrow"),
        PlotUi(3, "Field 3", "Bt Cotton", 2.0, "GROWING", 19, "Good", 6.6, 55, "Early pest scout")
    )

    val transactions = listOf(
        TransactionUi(1, "2026-12-14", "Field 1 Paddy", "EXPENSE", "Fertilizer", "IFFCO Urea & DAP", 101824.0, "PAID"),
        TransactionUi(2, "2026-12-10", "Field 2 Maize", "EXPENSE", "Labor", "Weeding & Harvest", 89096.0, "PAID"),
        TransactionUi(3, "2026-10-12", "Field 1 & 2", "EXPENSE", "Seeds", "Foundation Seeds", 60458.0, "PAID"),
        TransactionUi(4, "2026-09-22", "Field 3 Cotton", "EXPENSE", "Machinery", "Tractor Hire", 41366.0, "PAID"),
        TransactionUi(5, "2026-08-18", "Field 2 Maize", "EXPENSE", "Irrigation", "Drip & Diesel", 25456.0, "PAID"),
        TransactionUi(6, "2026-11-28", "Field 1 Paddy", "REVENUE", "Harvest Sale", "Davangere APMC", 492500.0, "SETTLED"),
        TransactionUi(7, "2026-11-15", "PM-KISAN", "REVENUE", "Subsidy", "19th Installment", 2000.0, "SETTLED"),
        TransactionUi(8, "2026-11-04", "Field 2 Maize", "REVENUE", "Harvest Lot", "Local Buyer", 348000.0, "PAYMENT_PENDING")
    )

    val mandiRates = listOf(
        MandiRateUi(1, "Davangere APMC", "Maize", "Hybrid", 4250.0, 2310.0, 2225.0, 45.0, 2.1),
        MandiRateUi(2, "Davangere APMC", "Paddy", "Sona Masuri", 4820.0, 2650.0, 2300.0, 45.0, 3.5),
        MandiRateUi(3, "Ranebennur APMC", "Cotton", "Bt Long", 1920.0, 7420.0, 7121.0, 110.0, 4.2),
        MandiRateUi(4, "Chitradurga APMC", "Onion", "Red Medium", 2180.0, 1420.0, null, 145.0, 18.0),
        MandiRateUi(5, "Hubli APMC", "Turmeric", "Salem", 940.0, 11200.0, null, 210.0, 8.6)
    )

    val requirements = listOf(
        RequirementUi(1, "REQ-884", "Venkatesh Naik", "DAP Fertilizer (10 Bags)", "Inputs", 14500.0, "HIGH", "PRE_VERIFIED"),
        RequirementUi(2, "REQ-883", "Venkatesh Naik", "Drip Pipeline Repair", "Irrigation", 4200.0, "MEDIUM", "SCHEDULED"),
        RequirementUi(3, "REQ-882", "Venkatesh Naik", "KCC Loan Top-up", "Credit", 75000.0, "HIGH", "IN_REVIEW"),
        RequirementUi(4, "REQ-878", "Channagiri FPO", "Stem Borer Bio-Spray", "Pest Care", 28000.0, "CRITICAL", "REQUESTED")
    )

    val pastAudits = listOf(
        PastAuditUi(1, "AUD-409", "Savitha Devi", "Rabi 2024 • Onion", "₹0", "₹22,000", "claim_slip_2024.pdf", "ADMIN_FINAL"),
        PastAuditUi(2, "AUD-407", "Mahesh K.", "Kharif 2023 • Paddy", "₹18,000", "₹32,500", "survey_2023.jpg", "CRITICAL")
    )

    fun effective2fa(user: UserSummary): Boolean =
        user.is2faRequiredOverride ?: if (user.role == "FARMER") policy.globalFarmer2fa else policy.globalStaff2fa

    fun nextEmployeeCode(districtCode: String = "DVG"): String =
        "EMP-${districtCode.uppercase()}-${nextEmpSeq.toString().padStart(3, '0')}"

    fun provisionEmployee(actorRole: String, fullName: String, role: String, block: String): CreateEmployeeResponse? {
        if (!Formatters.canManage(actorRole, role)) return null
        val code = nextEmployeeCode("DVG")
        nextEmpSeq += 1
        val tempPwd = Formatters.generateTempPassword(14)
        users.add(UserSummary(System.currentTimeMillis(), code, fullName, role, is2faRequiredOverride = true, forcePasswordChange = true, blockName = block))
        return CreateEmployeeResponse(code, fullName, role, tempPwd, "24h from creation")
    }
}
