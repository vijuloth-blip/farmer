package com.smartkrishi.app.data.local

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.migration.Migration
import androidx.sqlite.db.SupportSQLiteDatabase

@Database(
    entities = [CachedMandiEntity::class, OfflineInspectionEntity::class],
    version = 3,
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
                ).addMigrations(MIGRATION_1_2, MIGRATION_2_3).fallbackToDestructiveMigration().build().also { INSTANCE = it }
            }

        private val MIGRATION_1_2 = object : Migration(1, 2) {
            override fun migrate(db: SupportSQLiteDatabase) {
                db.execSQL("ALTER TABLE cached_mandi ADD COLUMN variety TEXT NOT NULL DEFAULT ''")
                db.execSQL("ALTER TABLE cached_mandi ADD COLUMN arrivalsQtl REAL NOT NULL DEFAULT 0")
            }
        }
        private val MIGRATION_2_3 = object : Migration(2, 3) {
            override fun migrate(db: SupportSQLiteDatabase) {
                db.execSQL("ALTER TABLE offline_inspection_queue ADD COLUMN farmerId INTEGER")
            }
        }
    }
}
