package com.smartkrishi.app.data.remote

import com.smartkrishi.app.data.model.*
import retrofit2.Response
import retrofit2.http.*

interface ApiService {
    @GET("session")
    suspend fun session(): Response<ApiEnvelope<SessionResponse>>

    @GET("bootstrap")
    suspend fun bootstrap(): Response<ApiEnvelope<Map<String, Any>>>

    @POST("auth/login")
    suspend fun farmerLogin(@Body body: LoginRequest): Response<ApiEnvelope<LoginResponse>>

    @POST("employee/auth/login")
    suspend fun employeeLogin(@Body body: LoginRequest): Response<ApiEnvelope<LoginResponse>>

    @POST("admin/auth/login")
    suspend fun adminLogin(@Body body: LoginRequest): Response<ApiEnvelope<LoginResponse>>

    @GET("market/rates")
    suspend fun getMandiRates(): Response<ApiEnvelope<List<MandiRateDto>>>

    @POST("employee/inspections")
    suspend fun submitInspection(@Body body: Map<String, String>): Response<ApiEnvelope<Map<String, Any>>>

    @GET("farmer/requirements")
    suspend fun getFarmerRequirements(): Response<ApiEnvelope<Map<String, Any>>>

    @GET("admin/security/users")
    suspend fun listSecurityUsers(@Query("role") role: String): Response<ApiEnvelope<Map<String, Any>>>

    @PATCH("admin/security/global-policy")
    suspend fun patchGlobalPolicy(@Body body: Map<String, Any>): Response<ApiEnvelope<SecurityPolicyDto>>

    @PATCH("admin/security/users/{id}/2fa")
    suspend fun toggleUser2fa(
        @Path("id") id: Long,
        @Body body: Map<String, Any?>
    ): Response<ApiEnvelope<UserSummary>>

    @POST("admin/security/users/{id}/reset-password")
    suspend fun resetUserPassword(
        @Path("id") id: Long,
        @Body body: Map<String, String>
    ): Response<ApiEnvelope<Map<String, Any>>>

    @POST("admin/security/employees/create-credentials")
    suspend fun createEmployeeCredentials(
        @Body body: CreateEmployeeRequest
    ): Response<ApiEnvelope<CreateEmployeeResponse>>

    @POST("admin/security/sessions/revoke-all")
    suspend fun revokeAllSessions(@Body body: Map<String, String>): Response<ApiEnvelope<Map<String, Any>>>
}
