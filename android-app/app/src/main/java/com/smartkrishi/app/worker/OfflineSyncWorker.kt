package com.smartkrishi.app.worker

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters

/** Keeps queued inspections intact until the server supports verified uploads. */
class OfflineSyncWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {
    override suspend fun doWork(): Result {
        // A completed scheduler run is not an upload acknowledgment.
        // Do not set synced=true until an upload endpoint confirms each record.
        return Result.success()
    }
}
