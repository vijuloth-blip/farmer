package com.smartkrishi.common;

public final class MaskingUtils {
    private MaskingUtils() {}

    public static String maskLast4(String value) {
        if (value == null || value.length() < 4) return "••••";
        return "•••• " + value.substring(value.length() - 4);
    }

    public static String maskIp(String ip) {
        if (ip == null || ip.isBlank()) return "0.0.••.0";
        if (ip.contains(":")) return ip.substring(0, Math.min(8, ip.length())) + ":••••";
        String[] parts = ip.split("\\.");
        if (parts.length == 4) {
            return parts[0] + "." + parts[1] + ".••." + parts[3];
        }
        return ip;
    }

    public static String maskEmail(String email) {
        if (email == null || !email.contains("@")) return "•••";
        String[] parts = email.split("@", 2);
        String local = parts[0];
        String vis = local.length() <= 2 ? local.substring(0, 1) : local.substring(0, 2);
        return vis + "•••@" + parts[1];
    }
}
