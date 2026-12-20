package com.smartkrishi.app.data.local

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase

@Database(
    entities = [CachedMandiEntity::class, OfflineInspectionEntity::class],
    version = 1,
    exportSchema = false
)
abstract class SmartKrishiDatabase : RoomDatabase() {
    abstract fun mandiDao(): MandiDao
    abstract fun offlineInspectionDao(): OfflineInspectionDao

    companion object {
        @Volatile private var INSTANCE: SmartKrishiDatabase? = null

        fun getInstance(context: Context): SmartKrishiDatabase =
            INSTANCE ?: synchronized(this) {
                INSTANCE ?: Room.databaseBuilder(
                    context.applicationContext,
                    SmartKrishiDatabase::class.java,
                    "smart_krishi_offline.db"
                ).fallbackToDestructiveMigration().build().also { INSTANCE = it }
            }
    }
}
