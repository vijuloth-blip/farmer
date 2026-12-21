package com.smartkrishi.controller;

import com.smartkrishi.model.User;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.Mockito.*;

class FarmerRequirementsControllerTest {
    @Test
    void farmerWithoutRequestsGetsAnEmptyQueueFromTheAccountScopedQuery() {
        JdbcTemplate db = mock(JdbcTemplate.class);
        Authentication auth = mock(Authentication.class);
        User user = mock(User.class);
        when(auth.getPrincipal()).thenReturn(user);
        when(user.getId()).thenReturn(45L);
        when(db.queryForList(anyString(), any(Object[].class))).thenAnswer(invocation ->
                invocation.<String>getArgument(0).contains("farmer_profiles")
                        ? List.of(Map.of("id", 81L)) : List.of());

        var response = new PortalDataController(db).farmerRequirements(auth);

        assertTrue(response.success());
        assertTrue(((Map<?, ?>) response.data().get("countsByStatus")).isEmpty());
        assertTrue(((List<?>) response.data().get("items")).isEmpty());
        verify(db).queryForList(contains("where farmer_id=?"), any(Object[].class));
    }
}
