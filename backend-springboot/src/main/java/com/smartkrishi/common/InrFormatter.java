package com.smartkrishi.common;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * Formats numbers using Indian numbering system (₹1,01,824 / ₹8,42,500 / ₹42.8 L / ₹1.84 Cr).
 * Strictly INR (₹) — never € or $.
 */
public final class InrFormatter {
    private InrFormatter() {}

    public static String format(BigDecimal amount) {
        if (amount == null) return "₹0";
        boolean neg = amount.signum() < 0;
        long rounded = amount.abs().setScale(0, RoundingMode.HALF_UP).longValue();
        String s = Long.toString(rounded);
        String formatted;
        if (s.length() <= 3) {
            formatted = s;
        } else {
            String last3 = s.substring(s.length() - 3);
            String rest = s.substring(0, s.length() - 3);
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < rest.length(); i++) {
                int fromRight = rest.length() - i;
                sb.append(rest.charAt(i));
                if (fromRight > 1 && fromRight % 2 == 1) {
                    sb.append(',');
                }
            }
            formatted = sb + "," + last3;
        }
        return (neg ? "-₹" : "₹") + formatted;
    }

    public static String formatCompact(BigDecimal amount) {
        if (amount == null) return "₹0";
        BigDecimal abs = amount.abs();
        String sign = amount.signum() < 0 ? "-" : "";
        if (abs.compareTo(BigDecimal.valueOf(10_000_000L)) >= 0) {
            return sign + "₹" + abs.divide(BigDecimal.valueOf(10_000_000L), 2, RoundingMode.HALF_UP) + " Cr";
        }
        if (abs.compareTo(BigDecimal.valueOf(100_000L)) >= 0) {
            return sign + "₹" + abs.divide(BigDecimal.valueOf(100_000L), 1, RoundingMode.HALF_UP) + " L";
        }
        return format(amount);
    }
}
