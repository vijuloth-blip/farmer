package com.smartkrishi.app.ui.navigation

internal enum class Portal(val title: String) {
    FARMER("Farmer"), EMPLOYEE("Employee"), ADMIN("Admin");

    companion object {
        fun forRole(role: String?): Portal? = when (role) {
            "FARMER" -> FARMER
            "FIELD_OFFICER", "AGRONOMIST", "MANDI_OPERATOR", "SOIL_LAB_TECH", "BLOCK_OFFICER" -> EMPLOYEE
            "ADMIN", "DISTRICT_ADMIN", "SUPER_ADMIN" -> ADMIN
            else -> null
        }
    }
}
