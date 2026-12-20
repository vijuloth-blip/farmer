-- =====================================================================
-- SMART KRISHI — Idempotent Demo Seed Data (Davangere, Karnataka)
-- NOTE: Non-production illustrative demo data only.
--       Seed passwords are placeholders — override via env vars on startup!
-- =====================================================================
USE smart_krishi;

INSERT IGNORE INTO roles (code, rank_level, label, description) VALUES
  ('SUPER_ADMIN',    100, 'Super Admin',     'Full system & global 2FA governance'),
  ('DISTRICT_ADMIN',  80, 'District Admin',  'District oversight, locked-ledger unlocks, non-super security'),
  ('BLOCK_OFFICER',   60, 'Block Officer',   'Block-level coordination & pre-verification'),
  ('FIELD_OFFICER',   40, 'Field Officer',   'Village KYC checks, GPS inspections, soil pickups'),
  ('AGRONOMIST',      40, 'Agronomist',      'Pest diagnostics, advisories & ticket replies'),
  ('MANDI_OPERATOR',  35, 'Mandi Operator',  'Daily APMC auction price entry & publish'),
  ('SOIL_LAB_TECH',   35, 'Soil Lab Tech',   'KVK NPK analysis & Soil Health Card publish'),
  ('FARMER',          10, 'Farmer',          'Own farm plots, ₹ ledger, requests, Mandi & schemes');

INSERT IGNORE INTO security_policies (id, global_staff_2fa, global_farmer_2fa, session_timeout_min, max_failed_logins, lockout_min, staff_pwd_rotation_days)
VALUES (1, TRUE, TRUE, 30, 5, 30, 90);

INSERT IGNORE INTO employee_id_sequences (district_code, next_seq) VALUES ('DVG', 49);

INSERT IGNORE INTO cold_storage_hubs (hub_name, block, total_capacity_qtl, booked_qtl, rate_per_qtl_month, early_discount_pct) VALUES
  ('Davangere APMC Hub',     'Davangere Rural', 2000.00, 1640.00, 105.88, 15.00),
  ('Harihar Agri-Park',      'Harihar',         1500.00,  960.00,  98.00, 12.00),
  ('Ranebennur Warehouse',   'Ranebennur',      1500.00,  800.00,  92.00, 10.00);

INSERT IGNORE INTO mandi_yards (state, district, yard_name, distance_km, est_freight_qtl, is_active, last_synced_at) VALUES
  ('Karnataka', 'Davangere',    'Davangere APMC',   6.2,  45.00, TRUE, NOW()),
  ('Karnataka', 'Davangere',    'Harihar APMC',    14.5,  65.00, TRUE, NOW()),
  ('Karnataka', 'Haveri',       'Ranebennur APMC', 34.0, 110.00, TRUE, NOW()),
  ('Karnataka', 'Chitradurga',  'Chitradurga APMC',62.0, 145.00, TRUE, NOW()),
  ('Karnataka', 'Tumkur',       'Tumkur APMC',    185.0, 260.00, TRUE, NOW()),
  ('Karnataka', 'Dharwad',      'Hubli APMC',     145.0, 210.00, TRUE, NOW()),
  ('Karnataka', 'Tumkur',       'Huliyar APMC',   112.0, 180.00, TRUE, NOW()),
  ('Karnataka', 'Bengaluru',    'Yeshwanthpur APMC',255.0,320.00, TRUE, NOW());

INSERT IGNORE INTO msp_benchmarks (commodity, variety, season, year, msp_price_inr, effective_from) VALUES
  ('Paddy',  'Sona Masuri', 'RABI', 2026, 2300.00, '2026-10-01'),
  ('Maize',  'Hybrid',      'RABI', 2026, 2225.00, '2026-10-01'),
  ('Cotton', 'Bt Long',     'RABI', 2026, 7121.00, '2026-10-01');

INSERT IGNORE INTO trending_crops (crop_name, forecast_pct, category, is_published) VALUES
  ('Turmeric (Haldi)',    18.00, 'Spices',  TRUE),
  ('Foxtail Millet / Ragi',14.00,'Millets', TRUE),
  ('Tur / Pigeon Pea',    12.00, 'Pulses',  TRUE),
  ('Basmati Paddy',       12.00, 'Grains',  TRUE),
  ('Onion',                8.40, 'Horticulture', TRUE),
  ('Ashwagandha',         16.00, 'Medicinal', TRUE);

INSERT IGNORE INTO system_settings (setting_key, value_non_secret) VALUES
  ('default_language', 'en'),
  ('currency_code', 'INR'),
  ('weight_unit', 'qtl'),
  ('area_unit', 'Ac'),
  ('connector_agmarknet_mode', 'SANDBOX_SYNC'),
  ('connector_agristack_mode', 'PLUGIN_READY'),
  ('connector_sms_status', 'CONNECTED'),
  ('demo_banner_enabled', 'true');

-- Actual user/profile rows with salted hashes are seeded safely on first boot by
-- com.smartkrishi.service.DataSeeder (Spring Boot) and local-preview-server/server.py
-- reading SUPER_ADMIN_SEED_PASS / SEED_STAFF_DEFAULT_PASS from environment variables.
