package com.smartkrishi.common;

import java.util.Map;
import java.util.Set;

/**
 * Enforces strict RBAC privilege hierarchy across Farmer, Employee, and Admin portals.
 * District/Block Admins CANNOT reset, suspend, or disable 2FA on a Super Admin.
 */
public final class RoleHierarchy {
    private static final Map<String, Integer> RANKS = Map.of(
            "SUPER_ADMIN", 100,
            "ADMIN", 90,
            "DISTRICT_ADMIN", 80,
            "BLOCK_OFFICER", 60,
            "FIELD_OFFICER", 40,
            "AGRONOMIST", 40,
            "MANDI_OPERATOR", 35,
            "SOIL_LAB_TECH", 35,
            "FARMER", 10
    );

    public static final Set<String> STAFF_ROLES = Set.of(
            "FIELD_OFFICER", "AGRONOMIST", "MANDI_OPERATOR", "SOIL_LAB_TECH", "BLOCK_OFFICER"
    );

    public static final Set<String> ADMIN_ROLES = Set.of(
            "SUPER_ADMIN", "DISTRICT_ADMIN", "ADMIN"
    );

    private RoleHierarchy() {}

    public static int rankOf(String role) {
        if (role == null) return 0;
        return RANKS.getOrDefault(role.toUpperCase(), 0);
    }

    public static boolean isAdmin(String role) {
        return role != null && ADMIN_ROLES.contains(role.toUpperCase());
    }

    public static boolean isSuperAdmin(String role) {
        return "SUPER_ADMIN".equalsIgnoreCase(role);
    }

    public static boolean isStaff(String role) {
        return role != null && (STAFF_ROLES.contains(role.toUpperCase()) || ADMIN_ROLES.contains(role.toUpperCase()));
    }

    public static boolean isFarmer(String role) {
        return "FARMER".equalsIgnoreCase(role);
    }

    /** Actor must strictly outrank target to reset password, toggle 2FA, or suspend account. */
    public static boolean canManageUser(String actorRole, String targetRole) {
        return rankOf(actorRole) > rankOf(targetRole);
    }
}

