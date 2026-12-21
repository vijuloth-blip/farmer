-- PostgreSQL only. Apply once after review. Existing accounts and profiles are untouched.
BEGIN;
CREATE TABLE farmer_registration (
 id uuid PRIMARY KEY,
 full_name varchar(100) NOT NULL,
 mobile varchar(13) NOT NULL UNIQUE CHECK (mobile ~ '^[+]91[6-9][0-9]{9}$'),
 district varchar(100) NOT NULL, state_name varchar(100) NOT NULL,
 village varchar(100), taluk varchar(100), acreage numeric(8,2), preferred_lang varchar(8) DEFAULT 'en',
 submitted_at timestamptz NOT NULL DEFAULT now(),
 status varchar(12) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','VERIFIED','ACTIVE')),
 verified_by bigint REFERENCES users(id), verified_at timestamptz,
 token_hash varchar(64) UNIQUE, expires_at timestamptz, enrollment_enc varchar(512),
 attempts integer NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
 activated_user bigint UNIQUE REFERENCES users(id), activated_at timestamptz,
 CHECK ((status = 'PENDING') = (verified_by IS NULL)),
 CHECK ((status = 'PENDING') = (verified_at IS NULL)),
 CHECK ((status = 'ACTIVE') = (activated_user IS NOT NULL)),
 CHECK ((status = 'ACTIVE') = (activated_at IS NOT NULL)),
 CHECK ((status = 'VERIFIED') = (token_hash IS NOT NULL)),
 CHECK ((status = 'VERIFIED') = (expires_at IS NOT NULL)),
 CHECK (status = 'VERIFIED' OR enrollment_enc IS NULL)
);
CREATE INDEX farmer_registration_queue ON farmer_registration (status, submitted_at);
COMMIT;
