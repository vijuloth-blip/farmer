package com.smartkrishi.service;

import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** Creates the empty registration queue schema in production; no farmer records are seeded. */
@Component
@Profile("prod")
@Order(1)
public class FarmerRegistrationSchemaInitializer implements CommandLineRunner {
    private final JdbcTemplate db;

    public FarmerRegistrationSchemaInitializer(JdbcTemplate db) {
        this.db = db;
    }

    @Override
    public void run(String... args) {
        db.execute("""
                CREATE TABLE IF NOT EXISTS farmer_registration (
                    id uuid PRIMARY KEY,
                    full_name varchar(100) NOT NULL,
                    email varchar(254) NOT NULL,
                    password_hash varchar(100) NOT NULL,
                    mobile varchar(13) NOT NULL UNIQUE CHECK (mobile ~ '^[+]91[6-9][0-9]{9}$'),
                    district varchar(100) NOT NULL,
                    state_name varchar(100) NOT NULL,
                    village varchar(100),
                    taluk varchar(100),
                    acreage numeric(12,2),
                    preferred_lang varchar(8) NOT NULL DEFAULT 'en',
                    submitted_at timestamptz NOT NULL DEFAULT now(),
                    status varchar(12) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','VERIFIED','ACTIVE')),
                    verified_by bigint REFERENCES users(id),
                    verified_at timestamptz,
                    token_hash varchar(64) UNIQUE,
                    expires_at timestamptz,
                    enrollment_enc varchar(512),
                    attempts integer NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
                    activated_user bigint UNIQUE REFERENCES users(id),
                    activated_at timestamptz,
                    CHECK ((status = 'PENDING') = (verified_by IS NULL)),
                    CHECK ((status = 'PENDING') = (verified_at IS NULL)),
                    CHECK ((status = 'ACTIVE') = (activated_user IS NOT NULL)),
                    CHECK ((status = 'ACTIVE') = (activated_at IS NOT NULL)),
                    CHECK ((status = 'VERIFIED') = (token_hash IS NOT NULL)),
                    CHECK ((status = 'VERIFIED') = (expires_at IS NOT NULL)),
                    CHECK (status = 'VERIFIED' OR enrollment_enc IS NULL)
                )
                """);
        db.execute("CREATE INDEX IF NOT EXISTS farmer_registration_queue ON farmer_registration (status, submitted_at)");
        db.execute("ALTER TABLE farmer_registration ADD COLUMN IF NOT EXISTS email varchar(254)");
        db.execute("ALTER TABLE farmer_registration ADD COLUMN IF NOT EXISTS password_hash varchar(100)");
        db.execute("ALTER TABLE farmer_registration ADD COLUMN IF NOT EXISTS village varchar(100)");
        db.execute("ALTER TABLE farmer_registration ADD COLUMN IF NOT EXISTS taluk varchar(100)");
        db.execute("ALTER TABLE farmer_registration ADD COLUMN IF NOT EXISTS acreage numeric(12,2)");
        db.execute("ALTER TABLE farmer_registration ADD COLUMN IF NOT EXISTS preferred_lang varchar(8) NOT NULL DEFAULT 'en'");
        db.execute("CREATE INDEX IF NOT EXISTS farmer_registration_email_lookup ON farmer_registration (lower(email))");
    }
}
