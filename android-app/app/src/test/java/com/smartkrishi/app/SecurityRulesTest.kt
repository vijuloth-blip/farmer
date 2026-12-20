package com.smartkrishi.app

import com.smartkrishi.app.util.Formatters
import org.junit.Assert.*
import org.junit.Test

class SecurityRulesTest {
    @Test
    fun inrFormattingMatchesIndianSystem() {
        assertEquals("₹8,42,500", Formatters.formatInr(842500.0))
        assertEquals("₹1,01,824", Formatters.formatInr(101824.0))
        assertEquals("-₹3,200", Formatters.formatInr(-3200.0))
    }

    @Test
    fun privilegeGuardBlocksLowerManagingHigher() {
        assertTrue(Formatters.canManage("SUPER_ADMIN", "DISTRICT_ADMIN"))
        assertTrue(Formatters.canManage("DISTRICT_ADMIN", "FIELD_OFFICER"))
        assertFalse(Formatters.canManage("DISTRICT_ADMIN", "SUPER_ADMIN"))
        assertFalse(Formatters.canManage("FARMER", "FIELD_OFFICER"))
    }

    @Test
    fun tempPasswordMeetsComplexityAndLength() {
        val pwd = Formatters.generateTempPassword(14)
        assertEquals(14, pwd.length)
        assertTrue(pwd.any { it.isUpperCase() })
        assertTrue(pwd.any { it.isLowerCase() })
        assertTrue(pwd.any { it.isDigit() })
    }
}
