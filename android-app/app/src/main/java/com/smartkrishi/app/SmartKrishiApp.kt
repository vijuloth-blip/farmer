package com.smartkrishi.app

import android.app.Application

class SmartKrishiApp : Application() {
    override fun onCreate() {
        super.onCreate()
        // Offline writes schedule one constrained sync job when the user creates a record.
        // Avoid a periodic empty worker that wakes the app every 15 minutes.
    }
}
