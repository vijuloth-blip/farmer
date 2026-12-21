package com.smartkrishi.app.data.local

import androidx.room.Entity
import androidx.room.PrimaryKey
import androidx.room.ColumnInfo

@Entity(tableName = "cached_mandi")
data class CachedMandiEntity(
    @PrimaryKey val id: Long,
    val yard: String,
    val commodity: String,
    @ColumnInfo(defaultValue = "''") val variety: String = "",
    @ColumnInfo(defaultValue = "0") val arrivalsQtl: Double = 0.0,
    val modalInr: Double,
    val mspInr: Double?,
    val dataSource: String,
    val updatedAt: Long
)

@Entity(tableName = "offline_inspection_queue")
data class OfflineInspectionEntity(
    @PrimaryKey(autoGenerate = true) val localId: Long = 0,
    val clientOfflineId: String,
    val farmerName: String,
    val farmerId: Long? = null,
    val auditType: String,
    val gpsCoords: String,
    val severityScore: Int,
    val estLossInr: Double,
    val notes: String,
    val compressedPhotoPath: String? = null,
    val syncStatus: String = "PENDING",
    val createdAt: Long = System.currentTimeMillis()
)
