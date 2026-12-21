package com.smartkrishi.app.worker

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import com.smartkrishi.app.data.local.SecurePrefs
import com.smartkrishi.app.data.local.SmartKrishiDatabase
import com.smartkrishi.app.data.remote.RetrofitClient
import java.io.File
import java.io.IOException
import java.util.Base64

/** Uploads queued employee inspections only after the API confirms each idempotent record. */
class OfflineSyncWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {
    override suspend fun doWork(): Result {
        val prefs = runCatching { SecurePrefs(applicationContext) }.getOrNull() ?: return Result.failure()
        if (prefs.jwtToken.isNullOrBlank()) return Result.failure()
        val database = SmartKrishiDatabase.getInstance(applicationContext)
        val pending = database.offlineInspectionDao().getPending()
        if (pending.isEmpty()) return Result.success()
        val api = RetrofitClient.create(prefs) {}

        for (item in pending) {
            val farmerId = item.farmerId ?: continue
            try {
                val coordinates = item.gpsCoords.split(',')
                val body = mutableMapOf(
                    "clientId" to item.clientOfflineId,
                    "farmer" to farmerId.toString(),
                    "type" to item.auditType,
                    "notes" to item.notes,
                    "severity" to item.severityScore.toString(),
                    "loss" to "0",
                    "cost" to item.estLossInr.toString()
                )
                val latitude = coordinates.getOrNull(0)?.trim().orEmpty()
                val longitude = coordinates.getOrNull(1)?.trim().orEmpty()
                if (latitude.isNotBlank() || longitude.isNotBlank()) {
                    if (latitude.isBlank() || longitude.isBlank()) return Result.failure()
                    body["lat"] = latitude
                    body["lng"] = longitude
                }
                item.compressedPhotoPath?.let { path ->
                    val file = File(path)
                    if (file.isFile && file.length() <= 350 * 1024) {
                        body["photo"] = "data:image/jpeg;base64," + Base64.getEncoder().encodeToString(file.readBytes())
                    } else return Result.failure()
                }
                val response = api.submitInspection(body)
                if (response.isSuccessful && response.body()?.success == true) {
                    database.offlineInspectionDao().markSynced(item.localId)
                } else if (response.code() >= 500 || response.code() == 408 || response.code() == 429) {
                    return Result.retry()
                } else {
                    // Leave rejected records pending so an employee can correct/retry them.
                    return Result.failure()
                }
            } catch (_: IOException) {
                return Result.retry()
            } catch (_: Exception) {
                return Result.retry()
            }
        }
        return Result.success()
    }
}
