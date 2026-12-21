package com.smartkrishi.app.ui.navigation

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class PortalTest {
    @Test fun accessAdviceDistinguishesLegacyAndNewResponses() {
        assertEquals(accessAdvice("""{"errors":["PORTAL_MISMATCH"]}"""),
            accessAdvice("""{"message":"Admin privileges required"}"""))
        check(accessAdvice("""{"message":"Temporary password expired; request Admin reset"}""").contains("reset"))
        check(accessAdvice("""{"errors":["TEMP_PASSWORD_EXPIRED"]}""").contains("password reset"))
        check(accessAdvice("""{"errors":["PASSWORD_CHANGE_REQUIRED"]}""").contains("change"))
        check(accessAdvice("""{"message":"untrusted response"}""").startsWith("Access denied"))
        check(accessAdvice("not json").startsWith("Access denied"))
    }

    @Test fun knownServerRolesChooseOnlyTheirPortal() {
        assertEquals(Portal.FARMER, Portal.forRole("FARMER"))
        assertEquals(Portal.EMPLOYEE, Portal.forRole("AGRONOMIST"))
        assertEquals(Portal.ADMIN, Portal.forRole("ADMIN"))
        assertEquals(Portal.ADMIN, Portal.forRole("SUPER_ADMIN"))
    }

    @Test fun unknownOrMissingRoleDoesNotOpenAPortal() {
        assertNull(Portal.forRole(null))
        assertNull(Portal.forRole("unknown"))
    }
}
