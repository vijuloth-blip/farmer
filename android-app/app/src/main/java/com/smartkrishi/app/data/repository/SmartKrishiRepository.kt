package com.smartkrishi.app.data.repository

import android.content.Context
import com.smartkrishi.app.data.local.CachedMandiEntity
import com.smartkrishi.app.data.local.SecurePrefs
import com.smartkrishi.app.data.model.*
import com.smartkrishi.app.data.remote.RetrofitClient
import com.smartkrishi.app.data.local.SmartKrishiDatabase
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import com.smartkrishi.app.data.local.OfflineInspectionEntity
import java.util.UUID

class SmartKrishiRepository(context: Context) {
    private val database = SmartKrishiDatabase.getInstance(context)
    private val api = RetrofitClient.create(SecurePrefs(context.applicationContext)) {}
    val mandiRates: Flow<List<MandiRateUi>> = database.mandiDao().observeAll().map { rows ->
        rows.map { row -> MandiRateUi(row.id, row.yard, row.commodity, row.variety, row.arrivalsQtl,
            row.modalInr, row.mspInr, 0.0, 0.0, row.dataSource) }
    }
    val pendingInspections: Flow<List<OfflineInspectionEntity>> = database.offlineInspectionDao().observePending()

    suspend fun queueInspection(farmerId: Long, farmerName: String, auditType: String,
                                gpsCoords: String, severity: Int, estLossInr: Double, notes: String) {
        database.offlineInspectionDao().enqueue(OfflineInspectionEntity(
            clientOfflineId = UUID.randomUUID().toString(), farmerName = farmerName,
            farmerId = farmerId, auditType = auditType, gpsCoords = gpsCoords,
            severityScore = severity, estLossInr = estLossInr, notes = notes
        ))
    }

    suspend fun refreshMandiRates(): Boolean = try {
        val response = api.getMandiRates()
        val rows = response.body()?.data
        if (!response.isSuccessful || response.body()?.success != true || rows == null) false
        else {
            database.mandiDao().replaceAll(rows.map { row -> CachedMandiEntity(
                id = row.id, yard = row.market, commodity = row.commodity,
                variety = row.variety, arrivalsQtl = row.arrivals_qtl,
                modalInr = row.modal_price, mspInr = row.msp_price,
                dataSource = row.source_name, updatedAt = System.currentTimeMillis()
            ) })
            true
        }
    } catch (_: Exception) { false }

    val users = emptyList<UserSummary>()
    val plots = emptyList<PlotUi>()
    val transactions = emptyList<TransactionUi>()
    val requirements = emptyList<RequirementUi>()
    val pastAudits = emptyList<PastAuditUi>()
}
