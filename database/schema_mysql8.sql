-- =====================================================================
-- SMART KRISHI (ಸ್ಮಾರ್ಟ್ ಕೃಷಿ) — Complete Unified MySQL 8 Database Schema
-- Covers: Farmer Portal (18 tables) + Employee Portal (14 tables) +
--         Admin Command & Security Portal (16 tables + users security cols)
-- Currency: INR (₹) | Weight: Quintals (qtl) | Land: Acres (Ac)
-- Reference Edition: v2.1 Bento • Dec 2026
-- =====================================================================

CREATE DATABASE IF NOT EXISTS smart_krishi
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE smart_krishi;

-- ---------------------------------------------------------------------
-- 1. RBAC ROLES, PERMISSIONS & CORE USERS (WITH SECURITY ENHANCEMENTS)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS roles (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  code        VARCHAR(40) NOT NULL UNIQUE,
  rank_level  INT NOT NULL, -- SUPER_ADMIN=100, DISTRICT_ADMIN=80, BLOCK_OFFICER=60, FIELD_OFFICER=40, AGRONOMIST=40, MANDI_OPERATOR=35, SOIL_LAB_TECH=35, FARMER=10
  label       VARCHAR(80) NOT NULL,
  description VARCHAR(255) NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS permissions (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  code        VARCHAR(80) NOT NULL UNIQUE,
  module      VARCHAR(40) NOT NULL,
  label       VARCHAR(160) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id       INT NOT NULL,
  permission_id INT NOT NULL,
  PRIMARY KEY (role_id, permission_id),
  CONSTRAINT fk_rp_role FOREIGN KEY (role_id) REFERENCES roles(id),
  CONSTRAINT fk_rp_perm FOREIGN KEY (permission_id) REFERENCES permissions(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS users (
  id                         BIGINT AUTO_INCREMENT PRIMARY KEY,
  email                      VARCHAR(160) NULL UNIQUE,
  mobile_number              VARCHAR(20) NULL UNIQUE,
  username_code              VARCHAR(40) NULL UNIQUE, -- EMP-DVG-042 / ADM-DVG-001 / SK-KA-2024-892
  password_hash              VARCHAR(255) NOT NULL,
  role                       VARCHAR(40) NOT NULL,
  preferred_lang             ENUM('en','kn','hi') NOT NULL DEFAULT 'en',
  is_2fa_required_override   BOOLEAN NULL DEFAULT NULL, -- NULL inherits global policy; TRUE/FALSE overrides per user
  mfa_secret_enc             VARCHAR(512) NULL,         -- AES-256-GCM encrypted TOTP secret
  mfa_enrolled               BOOLEAN NOT NULL DEFAULT FALSE,
  require_2fa_on_first_login BOOLEAN NOT NULL DEFAULT TRUE,
  force_password_change      BOOLEAN NOT NULL DEFAULT FALSE,
  password_changed_at        DATETIME NULL,
  temp_password_expires_at   DATETIME NULL,             -- 24-hour bound on admin-issued temporary passwords
  token_version              INT NOT NULL DEFAULT 1,    -- Incremented on reset/suspend/revoke to kill JWTs immediately
  failed_attempts            INT NOT NULL DEFAULT 0,
  locked_until               DATETIME NULL,
  status                     ENUM('ACTIVE','PENDING','FLAGGED','SUSPENDED') NOT NULL DEFAULT 'ACTIVE',
  created_by_admin_id        BIGINT NULL,
  created_at                 DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at                 DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_role_status (role, status),
  INDEX idx_users_username_code (username_code)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS otp_verifications (
  id          BIGINT AUTO_INCREMENT PRIMARY KEY,
  identifier  VARCHAR(160) NOT NULL,
  otp_hash    VARCHAR(255) NOT NULL,
  purpose     ENUM('LOGIN','REGISTER','RESET','TWO_FA','STEP_UP') NOT NULL,
  attempts    INT NOT NULL DEFAULT 0,
  expires_at  DATETIME NOT NULL,
  verified    BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_otp_identifier (identifier, purpose, verified)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS security_policies (
  id                        INT PRIMARY KEY DEFAULT 1,
  global_staff_2fa          BOOLEAN NOT NULL DEFAULT TRUE,
  global_farmer_2fa         BOOLEAN NOT NULL DEFAULT TRUE,
  session_timeout_min       INT NOT NULL DEFAULT 30,
  max_failed_logins         INT NOT NULL DEFAULT 5,
  lockout_min               INT NOT NULL DEFAULT 30,
  staff_pwd_rotation_days   INT NOT NULL DEFAULT 90,
  ip_guard_enabled          BOOLEAN NOT NULL DEFAULT TRUE,
  captcha_escalation        BOOLEAN NOT NULL DEFAULT TRUE,
  passkey_webauthn_enabled  BOOLEAN NOT NULL DEFAULT TRUE,
  anomaly_alerts_enabled    BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by                BIGINT NULL,
  updated_at                DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_secpol_user FOREIGN KEY (updated_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS password_reset_events (
  id             BIGINT AUTO_INCREMENT PRIMARY KEY,
  target_user_id BIGINT NOT NULL,
  initiated_by   BIGINT NULL,
  mode           ENUM('OTP_LINK','TEMP_PWD','SELF_SERVICE') NOT NULL,
  reason         VARCHAR(500) NOT NULL,
  token_hash     VARCHAR(255) NULL,
  expires_at     DATETIME NOT NULL,
  used_at        DATETIME NULL,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_pwd_reset_target (target_user_id, created_at),
  CONSTRAINT fk_pre_target FOREIGN KEY (target_user_id) REFERENCES users(id),
  CONSTRAINT fk_pre_actor  FOREIGN KEY (initiated_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS employee_id_sequences (
  district_code VARCHAR(10) PRIMARY KEY,
  next_seq      INT NOT NULL DEFAULT 1,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_sessions (
  id              BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id         BIGINT NOT NULL,
  device_label    VARCHAR(140) NOT NULL,
  ip_address      VARCHAR(64) NOT NULL,
  user_agent      VARCHAR(255) NULL,
  token_ver_issue INT NOT NULL,
  last_active_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at      DATETIME NOT NULL,
  revoked_at      DATETIME NULL,
  INDEX idx_sessions_user_active (user_id, revoked_at),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS trusted_devices (
  id                 BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id            BIGINT NOT NULL,
  device_label       VARCHAR(140) NOT NULL,
  refresh_token_hash VARCHAR(255) NOT NULL,
  expires_at         DATETIME NOT NULL,
  revoked_at         DATETIME NULL,
  created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_trusted_user (user_id, revoked_at),
  CONSTRAINT fk_trusted_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS webauthn_credentials (
  id             BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id        BIGINT NOT NULL,
  credential_id  VARCHAR(255) NOT NULL UNIQUE,
  public_key_pem TEXT NOT NULL,
  sign_count     BIGINT NOT NULL DEFAULT 0,
  label          VARCHAR(120) NOT NULL,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_used_at   DATETIME NULL,
  CONSTRAINT fk_wa_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS ip_allowlist (
  id         BIGINT AUTO_INCREMENT PRIMARY KEY,
  cidr_block VARCHAR(64) NOT NULL,
  label      VARCHAR(120) NOT NULL,
  role_scope ENUM('SUPER_ADMIN','ADMIN','ALL_STAFF') NOT NULL DEFAULT 'SUPER_ADMIN',
  is_active  BOOLEAN NOT NULL DEFAULT TRUE,
  created_by BIGINT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ip_creator FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS security_threat_events (
  id           BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id      BIGINT NULL,
  event_type   ENUM('LOCKOUT','IP_BLOCK','GEO_ANOMALY','BAD_2FA','PRIV_ESCALATION') NOT NULL,
  ip_masked    VARCHAR(64) NOT NULL,
  details_json JSON NULL,
  resolved     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_threats_created (created_at, resolved)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 2. PROFILES (FARMER, EMPLOYEE, ADMIN) & TERRITORY SCOPING
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS farmer_profiles (
  id               BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id          BIGINT NOT NULL UNIQUE,
  farmer_code      VARCHAR(40) NOT NULL UNIQUE,
  agristack_id     VARCHAR(64) NULL UNIQUE,
  aadhaar_last4    CHAR(4) NULL,
  full_name        VARCHAR(140) NOT NULL,
  state            VARCHAR(60) NOT NULL DEFAULT 'Karnataka',
  district         VARCHAR(80) NOT NULL,
  taluk            VARCHAR(80) NULL,
  village          VARCHAR(100) NOT NULL,
  total_acreage    DECIMAL(8,2) NOT NULL DEFAULT 0.00,
  soil_type        VARCHAR(80) NULL,
  bank_name        VARCHAR(120) NULL,
  bank_last4       CHAR(4) NULL,
  dbt_enabled      BOOLEAN NOT NULL DEFAULT FALSE,
  kyc_status       ENUM('PENDING_SCAN','OFFICER_CHECKED','VERIFIED','REUPLOAD_REQUIRED','DUPLICATE_FLAG') NOT NULL DEFAULT 'PENDING_SCAN',
  rtc_survey_no    VARCHAR(60) NULL,
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_farmer_district_village (district, village),
  INDEX idx_farmer_kyc (kyc_status),
  CONSTRAINT fk_fp_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS employee_profiles (
  id                 BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id            BIGINT NOT NULL UNIQUE,
  emp_code           VARCHAR(40) NOT NULL UNIQUE,
  full_name          VARCHAR(140) NOT NULL,
  role_title         VARCHAR(80) NOT NULL,
  supervisor_user_id BIGINT NULL,
  assigned_district  VARCHAR(80) NOT NULL,
  assigned_block     VARCHAR(140) NOT NULL,
  photo_url          VARCHAR(255) NULL,
  is_active          BOOLEAN NOT NULL DEFAULT TRUE,
  created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ep_user FOREIGN KEY (user_id) REFERENCES users(id),
  CONSTRAINT fk_ep_sup  FOREIGN KEY (supervisor_user_id) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS employee_territory_villages (
  id           BIGINT AUTO_INCREMENT PRIMARY KEY,
  employee_id  BIGINT NOT NULL,
  village_code VARCHAR(32) NOT NULL,
  village_name VARCHAR(100) NOT NULL,
  assigned_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  active       BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE KEY uq_emp_village (employee_id, village_code),
  INDEX idx_etv_village (village_name),
  CONSTRAINT fk_etv_emp FOREIGN KEY (employee_id) REFERENCES employee_profiles(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS admin_profiles (
  id             BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id        BIGINT NOT NULL UNIQUE,
  admin_code     VARCHAR(40) NOT NULL UNIQUE,
  full_name      VARCHAR(140) NOT NULL,
  district_scope VARCHAR(120) NOT NULL,
  dept_title     VARCHAR(120) NOT NULL,
  last_login_at  DATETIME NULL,
  last_login_ip  VARCHAR(64) NULL,
  CONSTRAINT fk_ap_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS attendance_logs (
  id               BIGINT AUTO_INCREMENT PRIMARY KEY,
  employee_id      BIGINT NOT NULL,
  shift_date       DATE NOT NULL,
  check_in_at      DATETIME NOT NULL,
  check_in_lat     DECIMAL(10,7) NULL,
  check_in_lng     DECIMAL(10,7) NULL,
  check_out_at     DATETIME NULL,
  distance_km      DECIMAL(7,2) NOT NULL DEFAULT 0.00,
  visits_completed INT NOT NULL DEFAULT 0,
  INDEX idx_att_emp_date (employee_id, shift_date),
  CONSTRAINT fk_att_emp FOREIGN KEY (employee_id) REFERENCES employee_profiles(id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 3. FARMER PORTAL CORE (PLOTS, CROPS, OPS, LEDGER, TASKS)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS plots (
  id              BIGINT AUTO_INCREMENT PRIMARY KEY,
  farmer_id       BIGINT NOT NULL,
  plot_name       VARCHAR(120) NOT NULL,
  survey_number   VARCHAR(60) NULL,
  acreage         DECIMAL(7,2) NOT NULL,
  soil_type       VARCHAR(80) NOT NULL,
  irrigation_type VARCHAR(60) NOT NULL DEFAULT 'Drip',
  soil_ph         DECIMAL(4,2) NULL,
  moisture_pct    DECIMAL(5,2) NULL,
  npk_status      VARCHAR(60) NULL,
  gps_lat         DECIMAL(10,7) NULL,
  gps_lng         DECIMAL(10,7) NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_plots_farmer (farmer_id),
  CONSTRAINT fk_plots_farmer FOREIGN KEY (farmer_id) REFERENCES farmer_profiles(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS crop_cycles (
  id                 BIGINT AUTO_INCREMENT PRIMARY KEY,
  plot_id            BIGINT NOT NULL,
  farmer_id          BIGINT NOT NULL,
  crop_name          VARCHAR(100) NOT NULL,
  variety            VARCHAR(100) NULL,
  season             ENUM('KHARIF','RABI','ZAID','ANNUAL') NOT NULL,
  year               INT NOT NULL,
  sowing_date        DATE NULL,
  est_harvest_date   DATE NULL,
  stage              ENUM('PLANNED','SOWN','GROWING','HARVESTED','SOLD','ARCHIVED') NOT NULL DEFAULT 'PLANNED',
  progress_pct       INT NOT NULL DEFAULT 0,
  health_status      VARCHAR(40) NOT NULL DEFAULT 'Optimal',
  next_activity      VARCHAR(160) NULL,
  duration_days      INT NULL,
  est_budget_inr     DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  expected_yield_qtl DECIMAL(10,2) NULL,
  actual_yield_qtl   DECIMAL(10,2) NULL,
  is_locked          BOOLEAN NOT NULL DEFAULT FALSE,
  version            INT NOT NULL DEFAULT 1,
  created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_cc_farmer_season (farmer_id, season, year),
  CONSTRAINT fk_cc_plot   FOREIGN KEY (plot_id) REFERENCES plots(id),
  CONSTRAINT fk_cc_farmer FOREIGN KEY (farmer_id) REFERENCES farmer_profiles(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS equipment_labor_bookings (
  id             BIGINT AUTO_INCREMENT PRIMARY KEY,
  farmer_id      BIGINT NOT NULL,
  plot_id        BIGINT NOT NULL,
  crop_cycle_id  BIGINT NULL,
  booking_type   VARCHAR(80) NOT NULL,
  provider_name  VARCHAR(120) NULL,
  scheduled_date DATE NOT NULL,
  cost_inr       DECIMAL(12,2) NOT NULL,
  status         ENUM('SCHEDULED','PAID','PENDING') NOT NULL DEFAULT 'SCHEDULED',
  INDEX idx_elb_farmer (farmer_id),
  CONSTRAINT fk_elb_farmer FOREIGN KEY (farmer_id) REFERENCES farmer_profiles(id),
  CONSTRAINT fk_elb_plot   FOREIGN KEY (plot_id) REFERENCES plots(id),
  CONSTRAINT fk_elb_cc     FOREIGN KEY (crop_cycle_id) REFERENCES crop_cycles(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS transactions (
  id                BIGINT AUTO_INCREMENT PRIMARY KEY,
  farmer_id         BIGINT NOT NULL,
  crop_cycle_id     BIGINT NULL,
  tx_type           ENUM('EXPENSE','REVENUE') NOT NULL,
  category          VARCHAR(60) NOT NULL,
  description       VARCHAR(255) NOT NULL,
  amount_inr        DECIMAL(12,2) NOT NULL,
  tx_date           DATE NOT NULL,
  settlement_status ENUM('PAID','SETTLED','PARTIAL_PAYMENT','PAYMENT_PENDING') NOT NULL DEFAULT 'PAID',
  receipt_url       VARCHAR(255) NULL,
  is_locked         BOOLEAN NOT NULL DEFAULT FALSE,
  created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_tx_farmer_date (farmer_id, tx_date),
  INDEX idx_tx_type_status (tx_type, settlement_status),
  CONSTRAINT fk_tx_farmer FOREIGN KEY (farmer_id) REFERENCES farmer_profiles(id),
  CONSTRAINT fk_tx_cc     FOREIGN KEY (crop_cycle_id) REFERENCES crop_cycles(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS daily_tasks (
  id           BIGINT AUTO_INCREMENT PRIMARY KEY,
  farmer_id    BIGINT NOT NULL,
  plot_id      BIGINT NULL,
  title        VARCHAR(200) NOT NULL,
  due_date     DATE NULL,
  task_type    VARCHAR(40) NOT NULL DEFAULT 'FIELD',
  is_done      BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at DATETIME NULL,
  INDEX idx_dt_farmer (farmer_id, is_done),
  CONSTRAINT fk_dt_farmer FOREIGN KEY (farmer_id) REFERENCES farmer_profiles(id),
  CONSTRAINT fk_dt_plot   FOREIGN KEY (plot_id) REFERENCES plots(id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 4. PAST / PRESENT / FUTURE WORKFLOWS & COLD STORAGE
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS past_problems (
  id                  BIGINT AUTO_INCREMENT PRIMARY KEY,
  farmer_id           BIGINT NOT NULL,
  crop_cycle_id       BIGINT NULL,
  crop_name           VARCHAR(100) NOT NULL,
  season              VARCHAR(20) NOT NULL,
  year                INT NOT NULL,
  problem_type        VARCHAR(60) NOT NULL,
  title               VARCHAR(180) NOT NULL,
  root_cause          VARCHAR(255) NULL,
  damage_pct          DECIMAL(5,2) NULL,
  financial_impact_inr DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  recovered_inr       DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  resolution_notes    VARCHAR(255) NULL,
  status              ENUM('RESOLVED','CLAIM_PENDING','PENDING_SETTLEMENT') NOT NULL DEFAULT 'PENDING_SETTLEMENT',
  is_locked           BOOLEAN NOT NULL DEFAULT TRUE,
  is_historical_entry BOOLEAN NOT NULL DEFAULT TRUE,
  version             INT NOT NULL DEFAULT 1,
  created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_pp_farmer_year (farmer_id, year, status),
  CONSTRAINT fk_pp_farmer FOREIGN KEY (farmer_id) REFERENCES farmer_profiles(id),
  CONSTRAINT fk_pp_cc     FOREIGN KEY (crop_cycle_id) REFERENCES crop_cycles(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS record_update_requests (
  id                  BIGINT AUTO_INCREMENT PRIMARY KEY,
  audit_code          VARCHAR(32) NOT NULL UNIQUE,
  farmer_id           BIGINT NOT NULL,
  target_table        VARCHAR(60) NOT NULL,
  target_record_id    BIGINT NOT NULL,
  field_name          VARCHAR(80) NOT NULL,
  old_value           VARCHAR(160) NOT NULL,
  requested_value     VARCHAR(160) NOT NULL,
  reason              VARCHAR(255) NOT NULL,
  comments            TEXT NULL,
  proof_url           VARCHAR(255) NULL,
  pre_verified_by     BIGINT NULL,
  pre_verified_at     DATETIME NULL,
  reviewed_by         BIGINT NULL,
  review_comment      TEXT NULL,
  status              ENUM('PENDING_REVIEW','FIELD_CHECK','PRE_VERIFIED','ADMIN_FINAL','CRITICAL','APPROVED','REJECTED') NOT NULL DEFAULT 'PENDING_REVIEW',
  version             INT NOT NULL DEFAULT 1, -- Optimistic locking prevents double-approval
  created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_rur_status (status, created_at),
  CONSTRAINT fk_rur_farmer FOREIGN KEY (farmer_id) REFERENCES farmer_profiles(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS present_requirements (
  id                  BIGINT AUTO_INCREMENT PRIMARY KEY,
  req_code            VARCHAR(32) NOT NULL UNIQUE,
  farmer_id           BIGINT NOT NULL,
  plot_id             BIGINT NULL,
  category            VARCHAR(60) NOT NULL,
  title               VARCHAR(180) NOT NULL,
  quantity            VARCHAR(60) NULL,
  est_cost_inr        DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  priority            ENUM('LOW','MEDIUM','HIGH','URGENT','CRITICAL') NOT NULL DEFAULT 'MEDIUM',
  status              ENUM('REQUESTED','IN_REVIEW','PRE_VERIFIED','SCHEDULED','APPROVED','HOLD_INFO','COMPLETED') NOT NULL DEFAULT 'REQUESTED',
  assigned_officer_id BIGINT NULL,
  depot_name          VARCHAR(120) NULL,
  notes               TEXT NULL,
  attachment_url      VARCHAR(255) NULL,
  created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_pr_farmer_status (farmer_id, status),
  INDEX idx_pr_priority (priority, status),
  CONSTRAINT fk_pr_farmer FOREIGN KEY (farmer_id) REFERENCES farmer_profiles(id),
  CONSTRAINT fk_pr_plot   FOREIGN KEY (plot_id) REFERENCES plots(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS future_goals (
  id                   BIGINT AUTO_INCREMENT PRIMARY KEY,
  farmer_id            BIGINT NOT NULL,
  target_season        VARCHAR(30) NOT NULL,
  target_year          INT NOT NULL,
  recommended_crop     VARCHAR(100) NOT NULL,
  acreage              DECIMAL(7,2) NOT NULL,
  soil_match_pct       INT NULL,
  demand_forecast_pct  DECIMAL(5,2) NULL,
  seed_budget          DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  fertilizer_budget    DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  labor_budget         DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  irrigation_budget    DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  projected_yield_qtl  DECIMAL(10,2) NULL,
  est_net_profit_inr   DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  status               ENUM('PLANNED','STORAGE_REQUESTED','BOOKED','COMPLETED') NOT NULL DEFAULT 'PLANNED',
  created_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_fg_crop_year (recommended_crop, target_year),
  CONSTRAINT fk_fg_farmer FOREIGN KEY (farmer_id) REFERENCES farmer_profiles(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS cold_storage_hubs (
  id                  BIGINT AUTO_INCREMENT PRIMARY KEY,
  hub_name            VARCHAR(140) NOT NULL UNIQUE,
  block               VARCHAR(80) NOT NULL,
  total_capacity_qtl  DECIMAL(10,2) NOT NULL,
  booked_qtl          DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  rate_per_qtl_month  DECIMAL(8,2) NOT NULL DEFAULT 25.00,
  early_discount_pct  DECIMAL(5,2) NOT NULL DEFAULT 15.00,
  updated_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS cold_storage_bookings (
  id             BIGINT AUTO_INCREMENT PRIMARY KEY,
  farmer_id      BIGINT NOT NULL,
  future_goal_id BIGINT NULL,
  hub_id         BIGINT NOT NULL,
  quantity_qtl   DECIMAL(10,2) NOT NULL,
  start_date     DATE NOT NULL,
  end_date       DATE NOT NULL,
  est_fee_inr    DECIMAL(12,2) NOT NULL,
  discount_pct   DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  status         ENUM('REQUESTED','BOOKED','CANCELLED') NOT NULL DEFAULT 'BOOKED',
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_csb_farmer FOREIGN KEY (farmer_id) REFERENCES farmer_profiles(id),
  CONSTRAINT fk_csb_hub    FOREIGN KEY (hub_id) REFERENCES cold_storage_hubs(id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 5. MANDI RATES, MSP BENCHMARKS, PRICE ALERTS & GUIDANCE
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS msp_benchmarks (
  id             BIGINT AUTO_INCREMENT PRIMARY KEY,
  commodity      VARCHAR(100) NOT NULL,
  variety        VARCHAR(100) NULL,
  season         VARCHAR(20) NOT NULL,
  year           INT NOT NULL,
  msp_price_inr  DECIMAL(10,2) NOT NULL,
  effective_from DATE NOT NULL,
  updated_by     BIGINT NULL,
  UNIQUE KEY uq_msp_comm_season (commodity, season, year)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS mandi_yards (
  id             BIGINT AUTO_INCREMENT PRIMARY KEY,
  state          VARCHAR(60) NOT NULL,
  district       VARCHAR(80) NOT NULL,
  yard_name      VARCHAR(120) NOT NULL UNIQUE,
  distance_km    DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  est_freight_qtl DECIMAL(8,2) NOT NULL DEFAULT 45.00,
  is_active      BOOLEAN NOT NULL DEFAULT TRUE,
  last_synced_at DATETIME NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS mandi_prices (
  id               BIGINT AUTO_INCREMENT PRIMARY KEY,
  yard_id          BIGINT NULL,
  state            VARCHAR(60) NOT NULL DEFAULT 'Karnataka',
  district         VARCHAR(80) NOT NULL,
  mandi_name       VARCHAR(120) NOT NULL,
  distance_ref_km  DECIMAL(6,2) NULL,
  commodity        VARCHAR(100) NOT NULL,
  variety          VARCHAR(100) NULL,
  arrivals_qtl     DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  min_price        DECIMAL(10,2) NOT NULL,
  max_price        DECIMAL(10,2) NOT NULL,
  modal_price      DECIMAL(10,2) NOT NULL,
  msp_price        DECIMAL(10,2) NULL,
  trend_delta_pct  DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  price_date       DATE NOT NULL,
  data_source      ENUM('LIVE_AGMARKNET','OFFICER_ENTRY','ADMIN_SYNCED','DEMO_SAMPLE') NOT NULL DEFAULT 'DEMO_SAMPLE',
  updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_mp_lookup (district, commodity, price_date)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS mandi_rate_drafts (
  id               BIGINT AUTO_INCREMENT PRIMARY KEY,
  yard_name        VARCHAR(120) NOT NULL,
  market_date      DATE NOT NULL,
  commodity        VARCHAR(100) NOT NULL,
  variety          VARCHAR(100) NULL,
  arrivals_qtl     DECIMAL(10,2) NOT NULL,
  min_price        DECIMAL(10,2) NOT NULL,
  max_price        DECIMAL(10,2) NOT NULL,
  modal_price      DECIMAL(10,2) NOT NULL,
  msp_price        DECIMAL(10,2) NULL,
  dod_pct          DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  outlier_slip_ref VARCHAR(60) NULL,
  data_source      VARCHAR(40) NOT NULL DEFAULT 'OFFICER_ENTRY',
  status           ENUM('DRAFT','VERIFIED','NEAR_MSP','OUTLIER_FLAGGED','PUBLISHED') NOT NULL DEFAULT 'DRAFT',
  published_by     BIGINT NULL,
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_mrd_yard_date (yard_name, market_date)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS price_alerts (
  id                BIGINT AUTO_INCREMENT PRIMARY KEY,
  farmer_id         BIGINT NOT NULL,
  mandi_name        VARCHAR(120) NOT NULL,
  commodity         VARCHAR(100) NOT NULL,
  target_price_inr  DECIMAL(10,2) NOT NULL,
  direction         ENUM('ABOVE','BELOW') NOT NULL DEFAULT 'ABOVE',
  is_active         BOOLEAN NOT NULL DEFAULT TRUE,
  last_triggered_at DATETIME NULL,
  created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_pa_farmer FOREIGN KEY (farmer_id) REFERENCES farmer_profiles(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS trending_crops (
  id             BIGINT AUTO_INCREMENT PRIMARY KEY,
  crop_name      VARCHAR(100) NOT NULL UNIQUE,
  forecast_pct   DECIMAL(5,2) NOT NULL,
  category       VARCHAR(60) NOT NULL,
  is_published   BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by     BIGINT NULL,
  updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS crop_guidance_guides (
  id                  BIGINT AUTO_INCREMENT PRIMARY KEY,
  region              VARCHAR(100) NOT NULL,
  season              ENUM('KHARIF','RABI','ZAID','PERENNIAL') NOT NULL,
  crop_name           VARCHAR(100) NOT NULL,
  soil_type           VARCHAR(80) NOT NULL,
  suitability_score   INT NOT NULL,
  duration_days       INT NOT NULL,
  water_req           VARCHAR(60) NOT NULL,
  sowing_window       VARCHAR(80) NOT NULL,
  est_cost_per_acre   DECIMAL(10,2) NOT NULL,
  est_income_per_acre DECIMAL(10,2) NOT NULL,
  varieties           VARCHAR(255) NULL,
  timeline_json       JSON NULL,
  ipm_json            JSON NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS schemes_applications (
  id                  BIGINT AUTO_INCREMENT PRIMARY KEY,
  farmer_id           BIGINT NOT NULL,
  scheme_name         VARCHAR(80) NOT NULL,
  reference_no        VARCHAR(80) NULL,
  amount_inr          DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  status              VARCHAR(60) NOT NULL,
  next_milestone_date DATE NULL,
  details             VARCHAR(255) NULL,
  updated_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_sa_farmer FOREIGN KEY (farmer_id) REFERENCES farmer_profiles(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS notification_preferences (
  id                   BIGINT AUTO_INCREMENT PRIMARY KEY,
  farmer_id            BIGINT NOT NULL UNIQUE,
  mandi_sms_whatsapp   BOOLEAN NOT NULL DEFAULT TRUE,
  pest_weather_alerts  BOOLEAN NOT NULL DEFAULT TRUE,
  scheme_deadlines     BOOLEAN NOT NULL DEFAULT TRUE,
  past_approval_notice BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_np_farmer FOREIGN KEY (farmer_id) REFERENCES farmer_profiles(id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 6. EMPLOYEE FIELD OPS (KYC REVIEWS, INSPECTIONS, TICKETS, SOIL, SYNC)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS kyc_reviews (
  id                 BIGINT AUTO_INCREMENT PRIMARY KEY,
  farmer_id          BIGINT NOT NULL,
  reviewed_by        BIGINT NOT NULL,
  aadhaar_match      BOOLEAN NOT NULL DEFAULT FALSE,
  rtc_match          BOOLEAN NOT NULL DEFAULT FALSE,
  dbt_passbook_match BOOLEAN NOT NULL DEFAULT FALSE,
  decision           ENUM('APPROVED','REUPLOAD','MASTER_APPROVED','SUSPENDED') NOT NULL,
  remarks            TEXT NULL,
  reviewed_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_kyc_farmer FOREIGN KEY (farmer_id) REFERENCES farmer_profiles(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS field_inspections (
  id                BIGINT AUTO_INCREMENT PRIMARY KEY,
  visit_code        VARCHAR(32) NOT NULL UNIQUE,
  employee_id       BIGINT NOT NULL,
  farmer_id         BIGINT NOT NULL,
  plot_id           BIGINT NULL,
  audit_type        VARCHAR(100) NOT NULL,
  gps_lat           DECIMAL(10,7) NULL,
  gps_lng           DECIMAL(10,7) NULL,
  severity_score    INT NOT NULL DEFAULT 0,
  est_loss_pct      DECIMAL(5,2) NULL,
  est_loss_inr      DECIMAL(12,2) NULL,
  notes             TEXT NULL,
  status            ENUM('SCHEDULED','IN_PROGRESS','SYNC_PENDING','VERIFIED','AUDIT_FILED') NOT NULL DEFAULT 'SCHEDULED',
  client_offline_id VARCHAR(80) NULL UNIQUE,
  visit_timestamp   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_fi_emp_status (employee_id, status),
  CONSTRAINT fk_fi_emp    FOREIGN KEY (employee_id) REFERENCES employee_profiles(id),
  CONSTRAINT fk_fi_farmer FOREIGN KEY (farmer_id) REFERENCES farmer_profiles(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS inspection_photos (
  id            BIGINT AUTO_INCREMENT PRIMARY KEY,
  inspection_id BIGINT NOT NULL,
  file_url      VARCHAR(255) NOT NULL,
  size_kb       INT NOT NULL,
  caption       VARCHAR(160) NULL,
  gps_lat       DECIMAL(10,7) NULL,
  gps_lng       DECIMAL(10,7) NULL,
  captured_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ip_insp FOREIGN KEY (inspection_id) REFERENCES field_inspections(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS request_verifications (
  id               BIGINT AUTO_INCREMENT PRIMARY KEY,
  target_type      ENUM('PRESENT_REQ','PAST_EDIT') NOT NULL,
  target_id        BIGINT NOT NULL,
  employee_id      BIGINT NOT NULL,
  depot_name       VARCHAR(120) NULL,
  depot_stock_note VARCHAR(160) NULL,
  decision         ENUM('FORWARD','HOLD') NOT NULL,
  notes            TEXT NOT NULL,
  verified_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_rv_emp FOREIGN KEY (employee_id) REFERENCES employee_profiles(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS support_tickets (
  id                   BIGINT AUTO_INCREMENT PRIMARY KEY,
  ticket_code          VARCHAR(32) NOT NULL UNIQUE,
  farmer_id            BIGINT NOT NULL,
  plot_id              BIGINT NULL,
  assigned_employee_id BIGINT NULL,
  category             VARCHAR(60) NOT NULL,
  subject              VARCHAR(180) NOT NULL,
  priority             ENUM('NORMAL','MEDIUM','HIGH','URGENT') NOT NULL DEFAULT 'NORMAL',
  source_lang          ENUM('en','kn','hi') NOT NULL DEFAULT 'en',
  status               ENUM('OPEN','URGENT_PEST','AWAITING_FARMER','ESCALATED','RESOLVED') NOT NULL DEFAULT 'OPEN',
  sla_due_at           DATETIME NULL,
  resolved_at          DATETIME NULL,
  created_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_st_emp_status (assigned_employee_id, status),
  CONSTRAINT fk_st_farmer FOREIGN KEY (farmer_id) REFERENCES farmer_profiles(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS ticket_messages (
  id                 BIGINT AUTO_INCREMENT PRIMARY KEY,
  ticket_id          BIGINT NOT NULL,
  sender_user_id     BIGINT NOT NULL,
  original_text      TEXT NULL,
  translated_text    TEXT NULL,
  source_lang        ENUM('en','kn','hi') NOT NULL DEFAULT 'en',
  media_type         ENUM('TEXT','PHOTO','AUDIO') NOT NULL DEFAULT 'TEXT',
  media_url          VARCHAR(255) NULL,
  audio_duration_sec INT NULL,
  created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_tm_ticket FOREIGN KEY (ticket_id) REFERENCES support_tickets(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS soil_samples (
  id           BIGINT AUTO_INCREMENT PRIMARY KEY,
  sample_code  VARCHAR(32) NOT NULL UNIQUE,
  farmer_id    BIGINT NOT NULL,
  plot_id      BIGINT NULL,
  lab_hub      VARCHAR(120) NOT NULL,
  collected_by BIGINT NULL,
  collected_at DATE NOT NULL,
  qr_code_val  VARCHAR(120) NOT NULL,
  status       ENUM('COLLECTED','AT_LAB','CARD_ISSUED','LOW_NUTRIENT_ALERT') NOT NULL DEFAULT 'COLLECTED',
  INDEX idx_ss_status (status),
  CONSTRAINT fk_ss_farmer FOREIGN KEY (farmer_id) REFERENCES farmer_profiles(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS soil_health_cards (
  id                    BIGINT AUTO_INCREMENT PRIMARY KEY,
  sample_id             BIGINT NOT NULL UNIQUE,
  ph_val                DECIMAL(4,2) NOT NULL,
  org_carbon_pct        DECIMAL(4,2) NOT NULL,
  n_kg_ha               DECIMAL(6,2) NOT NULL,
  p_kg_ha               DECIMAL(6,2) NOT NULL,
  k_kg_ha               DECIMAL(6,2) NOT NULL,
  zn_ppm                DECIMAL(5,2) NOT NULL,
  deficiency_flags_json JSON NULL,
  recommendation_en     TEXT NULL,
  recommendation_kn     TEXT NULL,
  recommendation_hi     TEXT NULL,
  pdf_url               VARCHAR(255) NULL,
  published_at          DATETIME NULL,
  CONSTRAINT fk_shc_sample FOREIGN KEY (sample_id) REFERENCES soil_samples(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS offline_sync_queue (
  id                BIGINT AUTO_INCREMENT PRIMARY KEY,
  employee_id       BIGINT NOT NULL,
  client_offline_id VARCHAR(80) NOT NULL UNIQUE,
  entity_type       VARCHAR(60) NOT NULL,
  payload_json      JSON NOT NULL,
  sync_status       ENUM('PENDING','SYNCED','FAILED') NOT NULL DEFAULT 'PENDING',
  error_msg         VARCHAR(255) NULL,
  synced_at         DATETIME NULL,
  created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 7. ADMIN ADVISORIES, SCHEDULED REPORTS, SETTINGS, BACKUPS & AUDIT LOG
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS advisories (
  id             BIGINT AUTO_INCREMENT PRIMARY KEY,
  advisory_code  VARCHAR(32) NOT NULL UNIQUE,
  created_by     BIGINT NOT NULL,
  target_block   VARCHAR(140) NOT NULL,
  target_crop    VARCHAR(140) NOT NULL,
  category       VARCHAR(80) NOT NULL,
  message_en     TEXT NOT NULL,
  message_kn     TEXT NULL,
  message_hi     TEXT NULL,
  channels_json  JSON NULL,
  est_recipients INT NOT NULL DEFAULT 0,
  sent_count     INT NOT NULL DEFAULT 0,
  status         ENUM('DRAFT','SCHEDULED','BROADCAST') NOT NULL DEFAULT 'BROADCAST',
  scheduled_at   DATETIME NULL,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS scheduled_reports (
  id            BIGINT AUTO_INCREMENT PRIMARY KEY,
  title         VARCHAR(180) NOT NULL,
  scope_json    JSON NULL,
  format        ENUM('PDF','XLSX','CSV') NOT NULL,
  cron_expr     VARCHAR(60) NULL,
  generated_by  VARCHAR(120) NOT NULL,
  last_run_at   DATETIME NULL,
  last_file_url VARCHAR(255) NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS system_settings (
  setting_key     VARCHAR(80) PRIMARY KEY,
  value_non_secret TEXT NOT NULL,
  updated_by      BIGINT NULL,
  updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS backup_logs (
  id          BIGINT AUTO_INCREMENT PRIMARY KEY,
  size_mb     DECIMAL(8,2) NOT NULL,
  storage_key VARCHAR(255) NOT NULL,
  encrypted   BOOLEAN NOT NULL DEFAULT TRUE,
  status      ENUM('SUCCESS','FAILED','RUNNING') NOT NULL DEFAULT 'SUCCESS',
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Append-Only Immutable 7-Year Audit Trail (INSERT & SELECT only for app audit user)
CREATE TABLE IF NOT EXISTS audit_logs (
  id              BIGINT AUTO_INCREMENT PRIMARY KEY,
  actor_user_id   BIGINT NULL,
  actor_role      VARCHAR(40) NOT NULL,
  actor_name      VARCHAR(140) NULL,
  target_user_id  BIGINT NULL,
  action          VARCHAR(64) NOT NULL,
  entity_type     VARCHAR(64) NOT NULL,
  entity_id       VARCHAR(80) NOT NULL,
  old_state_json  JSON NULL,
  new_state_json  JSON NULL,
  reason          VARCHAR(500) NULL,
  ip_address      VARCHAR(64) NOT NULL,
  prev_hash       CHAR(64) NULL,
  row_hash_sha256 CHAR(64) NOT NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_al_actor (actor_user_id, created_at),
  INDEX idx_al_action_entity (action, entity_type, entity_id),
  INDEX idx_al_target (target_user_id)
) ENGINE=InnoDB;
