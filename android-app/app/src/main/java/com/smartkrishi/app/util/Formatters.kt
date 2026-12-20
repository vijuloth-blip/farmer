package com.smartkrishi.app.util

import java.security.SecureRandom
import kotlin.math.abs
import kotlin.math.roundToLong

object Formatters {
    private const val UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ"
    private const val LOWER = "abcdefghijkmnopqrstuvwxyz"
    private const val DIGITS = "23456789"
    private const val SYMS = "@#%&*!?"
    private val rng = SecureRandom()

    /** Strictly Indian Rupee (₹) with Indian comma grouping (₹8,42,500 / ₹1,01,824). */
    fun formatInr(amount: Double): String {
        val neg = amount < 0
        val rounded = abs(amount).roundToLong().toString()
        val formatted = if (rounded.length <= 3) {
            rounded
        } else {
            val last3 = rounded.takeLast(3)
            val rest = rounded.dropLast(3)
            val sb = StringBuilder()
            rest.forEachIndexed { idx, ch ->
                sb.append(ch)
                val fromRight = rest.length - idx
                if (fromRight > 1 && fromRight % 2 == 1) sb.append(',')
            }
            "$sb,$last3"
        }
        return if (neg) "-₹$formatted" else "₹$formatted"
    }

    fun maskLast4(raw: String?): String {
        if (raw.isNullOrBlank() || raw.length < 4) return "••••"
        return "•••• ${raw.takeLast(4)}"
    }

    /** CSPRNG temporary password generator (12–14 chars) for Admin Employee onboarding preview. */
    fun generateTempPassword(length: Int = 14): String {
        val n = length.coerceIn(12, 20)
        val pool = UPPER + LOWER + DIGITS + SYMS
        val chars = mutableListOf(
            UPPER[rng.nextInt(UPPER.length)],
            LOWER[rng.nextInt(LOWER.length)],
            DIGITS[rng.nextInt(DIGITS.length)],
            SYMS[rng.nextInt(SYMS.length)]
        )
        repeat(n - 4) { chars.add(pool[rng.nextInt(pool.length)]) }
        chars.shuffle(rng)
        return chars.joinToString("")
    }

    fun roleRank(role: String): Int = when (role.uppercase()) {
        "SUPER_ADMIN" -> 100
        "DISTRICT_ADMIN" -> 80
        "BLOCK_OFFICER" -> 60
        "FIELD_OFFICER", "AGRONOMIST" -> 40
        "MANDI_OPERATOR", "SOIL_LAB_TECH" -> 35
        "FARMER" -> 10
        else -> 0
    }

    fun canManage(actorRole: String, targetRole: String): Boolean =
        roleRank(actorRole) > roleRank(targetRole)
}
