package com.smartkrishi.app.data.model

data class ApiEnvelope<T>(
    val success: Boolean,
    val message: String,
    val data: T?,
    val errors: List<String> = emptyList(),
    val timestamp: String = ""
)

data class FarmerQuestion(val id: String, val left: Int, val right: Int)

data class LoginRequest(
    val identifier: String,
    val password: String,
    val otp: String = "",
    val deviceLabel: String = "Android App",
    val questionId: String? = null,
    val mathAnswer: String? = null
)

data class UserSummary(
    val id: Long,
    val usernameCode: String,
    val fullName: String,
    val role: String,
    val preferredLang: String = "en",
    val is2faRequiredOverride: Boolean? = null,
    val effective2fa: Boolean = true,
    val forcePasswordChange: Boolean = false,
    val status: String = "ACTIVE",
    val blockName: String = "Davangere Rural",
    val tokenVersion: Int = 1
)

data class LoginResponse(
    val token: String?,
    val mfaRequired: Boolean = false,
    val user: UserSummary? = null,
    val role: String? = null
)

data class SessionResponse(val role: String? = null)

data class SecurityPolicyDto(
    val globalStaff2fa: Boolean = true,
    val globalFarmer2fa: Boolean = true,
    val sessionTimeoutMin: Int = 30,
    val maxFailedLogins: Int = 5,
    val lockoutMin: Int = 30,
    val staffPwdRotationDays: Int = 90,
    val ipGuardEnabled: Boolean = true,
    val passkeyWebauthnEnabled: Boolean = true,
    val anomalyAlertsEnabled: Boolean = true
)

data class CreateEmployeeRequest(
    val fullName: String,
    val role: String,
    val districtCode: String = "DVG",
    val assignedBlock: String,
    val require2faOnFirstLogin: Boolean = true,
    val forcePasswordChange: Boolean = true
)

data class CreateEmployeeResponse(
    val employeeId: String,
    val fullName: String,
    val role: String,
    val oneTimeTempPassword: String,
    val expiresAt: String
)

data class PlotUi(
    val id: Long,
    val name: String,
    val crop: String,
    val acres: Double,
    val stage: String,
    val progressPct: Int,
    val health: String,
    val soilPh: Double,
    val moisturePct: Int,
    val nextTask: String,
    val locked: Boolean = false
)

data class TransactionUi(
    val id: Long,
    val date: String,
    val plot: String,
    val type: String,
    val category: String,
    val description: String,
    val amountInr: Double,
    val status: String
)

data class MandiRateUi(
    val id: Long,
    val yard: String,
    val commodity: String,
    val variety: String,
    val arrivalsQtl: Double,
    val modalInr: Double,
    val mspInr: Double?,
    val freightInr: Double,
    val trendPct: Double,
    val dataSource: String = "DEMO_SAMPLE"
)

data class RequirementUi(
    val id: Long,
    val code: String,
    val farmer: String,
    val title: String,
    val category: String,
    val costInr: Double,
    val priority: String,
    val status: String
)

data class PastAuditUi(
    val id: Long,
    val code: String,
    val farmer: String,
    val seasonCrop: String,
    val oldVal: String,
    val newVal: String,
    val proof: String,
    val status: String
)
