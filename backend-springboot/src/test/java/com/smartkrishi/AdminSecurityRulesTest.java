package com.smartkrishi;

import com.smartkrishi.common.CryptoService;
import com.smartkrishi.common.InrFormatter;
import com.smartkrishi.common.MaskingUtils;
import com.smartkrishi.common.RoleHierarchy;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.*;

class AdminSecurityRulesTest {

    @Test
    void testPrivilegeHierarchyBlocksDistrictAdminAgainstSuperAdmin() {
        assertTrue(RoleHierarchy.canManageUser("SUPER_ADMIN", "DISTRICT_ADMIN"));
        assertTrue(RoleHierarchy.canManageUser("DISTRICT_ADMIN", "FIELD_OFFICER"));
        assertTrue(RoleHierarchy.canManageUser("DISTRICT_ADMIN", "FARMER"));
        assertFalse(RoleHierarchy.canManageUser("DISTRICT_ADMIN", "SUPER_ADMIN"));
        assertTrue(RoleHierarchy.canManageUser("FIELD_OFFICER", "FARMER"));
        assertFalse(RoleHierarchy.canManageUser("FARMER", "FIELD_OFFICER"));
        assertFalse(RoleHierarchy.canManageUser("BLOCK_OFFICER", "DISTRICT_ADMIN"));
    }

    @Test
    void testInrIndianCommaFormatting() {
        assertEquals("₹8,42,500", InrFormatter.format(new BigDecimal("842500")));
        assertEquals("₹1,01,824", InrFormatter.format(new BigDecimal("101824")));
        assertEquals("-₹3,200", InrFormatter.format(new BigDecimal("-3200")));
        assertEquals("₹42.8 L", InrFormatter.formatCompact(new BigDecimal("4280000")));
        assertEquals("₹1.84 Cr", InrFormatter.formatCompact(new BigDecimal("18400000")));
    }

    @Test
    void testCsprngTempPasswordAndAesGcmRoundTrip() {
        CryptoService cs = new CryptoService("unit-test-encryption-key-material-2026");
        String pwd = cs.generateTempPassword(14);
        assertEquals(14, pwd.length());
        assertTrue(pwd.chars().anyMatch(Character::isUpperCase));
        assertTrue(pwd.chars().anyMatch(Character::isLowerCase));
        assertTrue(pwd.chars().anyMatch(Character::isDigit));

        String secret = "JBSWY3DPEHPK3PXP";
        String enc = cs.encryptSecret(secret);
        assertNotEquals(secret, enc);
        assertEquals(secret, cs.decryptSecret(enc));
    }

    @Test
    void testMasking() {
        assertEquals("•••• 4821", MaskingUtils.maskLast4("123456784821"));
        assertEquals("103.24.••.12", MaskingUtils.maskIp("103.24.99.12"));
    }
}
