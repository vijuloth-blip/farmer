package com.smartkrishi.app.data.local

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import kotlinx.coroutines.flow.Flow

@Dao
interface MandiDao {
    @Query("SELECT * FROM cached_mandi ORDER BY yard, commodity")
    fun observeAll(): Flow<List<CachedMandiEntity>>

    @Query("DELETE FROM cached_mandi")
    suspend fun clear()

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(rows: List<CachedMandiEntity>)

    @androidx.room.Transaction
    suspend fun replaceAll(rows: List<CachedMandiEntity>) {
        clear()
        if (rows.isNotEmpty()) upsertAll(rows)
    }
}

@Dao
interface OfflineInspectionDao {
    @Query("SELECT * FROM offline_inspection_queue WHERE syncStatus = 'PENDING' ORDER BY createdAt ASC")
    fun observePending(): Flow<List<OfflineInspectionEntity>>

    @Query("SELECT * FROM offline_inspection_queue WHERE syncStatus = 'PENDING' ORDER BY createdAt ASC")
    suspend fun getPending(): List<OfflineInspectionEntity>

    @Query("SELECT COUNT(*) FROM offline_inspection_queue WHERE syncStatus = 'PENDING'")
    suspend fun pendingCount(): Int

    @Insert
    suspend fun enqueue(item: OfflineInspectionEntity): Long

    @Query("UPDATE offline_inspection_queue SET syncStatus = 'SYNCED' WHERE localId = :id")
    suspend fun markSynced(id: Long)
}
