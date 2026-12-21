package com.smartkrishi.app.data.remote

import com.smartkrishi.app.BuildConfig
import com.smartkrishi.app.data.local.SecurePrefs
import okhttp3.Interceptor
import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import java.util.concurrent.TimeUnit

object RetrofitClient {
    fun create(prefs: SecurePrefs, onUnauthorized: () -> Unit): ApiService {
        val authInterceptor = Interceptor { chain ->
            val builder = chain.request().newBuilder()
            val token = prefs.jwtToken
            token?.let { builder.header("Authorization", "Bearer $it") }
            val response = chain.proceed(builder.build())
            if (token != null && response.code == 401 && prefs.jwtToken == token) {
                prefs.clearSession()
                onUnauthorized()
            }
            response
        }
        val logger = HttpLoggingInterceptor().apply {
            level = if (BuildConfig.DEBUG) HttpLoggingInterceptor.Level.BASIC else HttpLoggingInterceptor.Level.NONE
        }
        val client = OkHttpClient.Builder()
            .followRedirects(false)
            .followSslRedirects(false)
            .connectTimeout(10, TimeUnit.SECONDS)
            .readTimeout(if (BuildConfig.DEBUG) 20L else 35L, TimeUnit.SECONDS)
            .callTimeout(if (BuildConfig.DEBUG) 30L else 45L, TimeUnit.SECONDS)
            .addInterceptor(authInterceptor)
            .addInterceptor(logger)
            .build()

        return Retrofit.Builder()
            .baseUrl(BuildConfig.API_BASE_URL)
            .client(client)
            .addConverterFactory(GsonConverterFactory.create())
            .build()
            .create(ApiService::class.java)
    }
}
