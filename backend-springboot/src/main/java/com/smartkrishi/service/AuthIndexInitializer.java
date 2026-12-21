package com.smartkrishi.service;

import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** Adds lookup indexes used by sign-in and the portal directory filters. */
@Component
@Profile("prod")
@Order(3)
public class AuthIndexInitializer implements CommandLineRunner {
    private final JdbcTemplate db;

    public AuthIndexInitializer(JdbcTemplate db) {
        this.db = db;
    }

    @Override
    public void run(String... args) {
        db.execute("CREATE INDEX IF NOT EXISTS users_email_lower_idx ON users (lower(email))");
        db.execute("CREATE INDEX IF NOT EXISTS users_username_code_lower_idx ON users (lower(username_code))");
        db.execute("CREATE INDEX IF NOT EXISTS users_role_status_idx ON users (role, status)");
        db.execute("CREATE INDEX IF NOT EXISTS users_status_role_idx ON users (status, role)");
        db.execute("CREATE INDEX IF NOT EXISTS farmer_profiles_district_id_idx ON farmer_profiles (district, id DESC)");
        db.execute("CREATE INDEX IF NOT EXISTS employee_profiles_territory_idx ON employee_profiles (assigned_district, assigned_block, id)");
        db.execute("CREATE INDEX IF NOT EXISTS present_requirements_farmer_created_idx ON present_requirements (farmer_id, created_at DESC, id DESC)");
        db.execute("CREATE INDEX IF NOT EXISTS present_requirements_assignee_status_idx ON present_requirements (assigned_officer_id, status, created_at DESC)");
        db.execute("CREATE INDEX IF NOT EXISTS field_inspections_employee_time_idx ON field_inspections (employee_id, visit_timestamp DESC)");
        db.execute("CREATE INDEX IF NOT EXISTS record_updates_farmer_created_idx ON record_update_requests (farmer_id, created_at DESC, id DESC)");
        db.execute("CREATE INDEX IF NOT EXISTS audit_logs_created_idx ON audit_logs (created_at DESC, id DESC)");
    }
}
