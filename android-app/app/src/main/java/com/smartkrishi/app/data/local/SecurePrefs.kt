package com.smartkrishi.app.data.local

import android.content.Context
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey

class SecurePrefs(context: Context) {
    private val masterKey = MasterKey.Builder(context)
        .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
        .build()

    private val prefs = EncryptedSharedPreferences.create(
        context,
        "sk_secure_prefs",
        masterKey,
        EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
        EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
    )

    var jwtToken: String?
        get() = prefs.getString("jwt_token", null)
        set(value) = prefs.edit().putString("jwt_token", value).apply()

    var activeRole: String
        get() = prefs.getString("active_role", "FARMER") ?: "FARMER"
        set(value) = prefs.edit().putString("active_role", value).apply()

    var preferredLang: String
        get() = prefs.getString("preferred_lang", "en") ?: "en"
        set(value) = prefs.edit().putString("preferred_lang", value).apply()

    fun clearSession() {
        prefs.edit().remove("jwt_token").remove("active_role").apply()
    }
}
