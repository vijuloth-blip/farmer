package com.smartkrishi.app.data.local

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query

@Dao
interface MandiDao {
    @Query("SELECT * FROM cached_mandi ORDER BY yard, commodity")
    suspend fun getAll(): List<CachedMandiEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(rows: List<CachedMandiEntity>)
}

@Dao
interface OfflineInspectionDao {
    @Query("SELECT * FROM offline_inspection_queue WHERE syncStatus = 'PENDING' ORDER BY createdAt ASC")
    suspend fun getPending(): List<OfflineInspectionEntity>

    @Query("SELECT COUNT(*) FROM offline_inspection_queue WHERE syncStatus = 'PENDING'")
    suspend fun pendingCount(): Int

    @Insert
    suspend fun enqueue(item: OfflineInspectionEntity): Long

    @Query("UPDATE offline_inspection_queue SET syncStatus = 'SYNCED' WHERE localId = :id")
    suspend fun markSynced(id: Long)
}
