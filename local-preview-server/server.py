#!/usr/bin/env python3
"""
SMART KRISHI — Zero-Dependency Local Full-Stack Preview Server (Python 3 + SQLite3)
Serves /web-app/ static files AND implements the /api/v1/** REST API matching the
Spring Boot 3 + MySQL 8 backend contract for instant local execution & testing.

Usage:
  python3 server.py                 # listens on http://localhost:8080
  PORT=9000 python3 server.py       # custom port
"""

import base64
import hashlib
import hmac
import json
import mimetypes
import os
import re
import secrets
import sqlite3
import string
import time
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
WEB_DIR = os.path.abspath(os.path.join(BASE_DIR, "..", "web-app"))
DB_PATH = os.environ.get("SK_SQLITE_PATH", os.path.join(BASE_DIR, "smart_krishi.db"))
JWT_SECRET = os.environ.get("JWT_SECRET", "local-preview-dev-secret-change-in-production-2026")
DEMO_MODE = os.environ.get("SK_DEMO_MODE", "true").lower() == "true"

ROLE_RANKS = {
    "SUPER_ADMIN": 100,
    "DISTRICT_ADMIN": 80,
    "BLOCK_OFFICER": 60,
    "FIELD_OFFICER": 40,
    "AGRONOMIST": 40,
    "MANDI_OPERATOR": 35,
    "SOIL_LAB_TECH": 35,
    "FARMER": 10,
}
STAFF_ROLES = {"FIELD_OFFICER", "AGRONOMIST", "MANDI_OPERATOR", "SOIL_LAB_TECH", "BLOCK_OFFICER"}
ADMIN_ROLES = {"SUPER_ADMIN", "DISTRICT_ADMIN"}


def now_iso():
    return datetime.now(timezone(timedelta(hours=5, minutes=30))).strftime("%Y-%m-%d %H:%M:%S")


def mask_ip(ip: str) -> str:
    if not ip:
        return "0.0.••.0"
    parts = ip.split(".")
    if len(parts) == 4:
        return f"{parts[0]}.{parts[1]}.••.{parts[3]}"
    return ip[:8] + ":••"


def hash_password(raw: str) -> str:
    salt = secrets.token_bytes(16)
    dk = hashlib.scrypt(raw.encode("utf-8"), salt=salt, n=16384, r=8, p=1, dklen=32)
    return "scrypt$" + base64.b64encode(salt).decode() + "$" + base64.b64encode(dk).decode()


def verify_password(raw: str, stored: str) -> bool:
    if not stored or not stored.startswith("scrypt$"):
        return False
    _, s_b64, d_b64 = stored.split("$", 2)
    salt = base64.b64decode(s_b64)
    expected = base64.b64decode(d_b64)
    dk = hashlib.scrypt(raw.encode("utf-8"), salt=salt, n=16384, r=8, p=1, dklen=32)
    return hmac.compare_digest(dk, expected)


def gen_temp_password(length: int = 14) -> str:
    upper = "ABCDEFGHJKLMNPQRSTUVWXYZ"
    lower = "abcdefghijkmnopqrstuvwxyz"
    digits = "23456789"
    syms = "@#$%&*!?"
    pool = upper + lower + digits + syms
    chars = [secrets.choice(upper), secrets.choice(lower), secrets.choice(digits), secrets.choice(syms)]
    chars += [secrets.choice(pool) for _ in range(max(12, length) - 4)]
    secrets.SystemRandom().shuffle(chars)
    return "".join(chars)


def b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def b64url_dec(s: str) -> bytes:
    pad = "=" * ((4 - len(s) % 4) % 4)
    return base64.urlsafe_b64decode(s + pad)


def sign_jwt(payload: dict, exp_sec: int = 28800) -> str:
    hdr = b64url(json.dumps({"alg": "HS256", "typ": "JWT"}).encode())
    p = dict(payload)
    p["iat"] = int(time.time())
    p["exp"] = int(time.time()) + exp_sec
    body = b64url(json.dumps(p).encode())
    sig = hmac.new(JWT_SECRET.encode(), f"{hdr}.{body}".encode(), hashlib.sha256).digest()
    return f"{hdr}.{body}.{b64url(sig)}"


def verify_jwt(token: str):
    try:
        parts = token.split(".")
        if len(parts) != 3:
            return None
        hdr, body, sig = parts
        expected = b64url(hmac.new(JWT_SECRET.encode(), f"{hdr}.{body}".encode(), hashlib.sha256).digest())
        if not hmac.compare_digest(sig, expected):
            return None
        payload = json.loads(b64url_dec(body).decode())
        if payload.get("exp", 0) < int(time.time()):
            return None
        return payload
    except Exception:
        return None


def get_conn():
    conn = sqlite3.connect(DB_PATH, timeout=15)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def append_audit(conn, actor_id, actor_role, actor_name, target_id, action, entity_type, entity_id, old_state, new_state, reason, ip):
    prev = conn.execute("SELECT row_hash_sha256 FROM audit_logs ORDER BY id DESC LIMIT 1").fetchone()
    prev_hash = prev["row_hash_sha256"] if prev else "GENESIS"
    ts = now_iso()
    mip = mask_ip(ip)
    oj = json.dumps(old_state) if old_state is not None else None
    nj = json.dumps(new_state) if new_state is not None else None
    raw = f"{prev_hash}|{actor_id}|{actor_role}|{target_id}|{action}|{entity_type}|{entity_id}|{oj}|{nj}|{reason}|{mip}|{ts}"
    rh = hashlib.sha256(raw.encode("utf-8")).hexdigest()
    conn.execute(
        """INSERT INTO audit_logs
           (actor_user_id, actor_role, actor_name, target_user_id, action, entity_type, entity_id,
            old_state_json, new_state_json, reason, ip_address, prev_hash, row_hash_sha256, created_at)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
        (actor_id, actor_role, actor_name, target_id, action, entity_type, str(entity_id), oj, nj, reason, mip, prev_hash, rh, ts),
    )


def init_db():
    conn = get_conn()
    conn.executescript("""
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE,
      mobile_number TEXT UNIQUE,
      username_code TEXT UNIQUE,
      full_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL,
      preferred_lang TEXT NOT NULL DEFAULT 'en',
      is_2fa_required_override INTEGER DEFAULT NULL,
      mfa_enrolled INTEGER NOT NULL DEFAULT 0,
      require_2fa_on_first_login INTEGER NOT NULL DEFAULT 1,
      force_password_change INTEGER NOT NULL DEFAULT 0,
      password_changed_at TEXT,
      temp_password_expires_at TEXT,
      token_version INTEGER NOT NULL DEFAULT 1,
      failed_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until TEXT,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      district TEXT DEFAULT 'Davangere',
      block_name TEXT DEFAULT 'Davangere Rural',
      village TEXT DEFAULT 'Malebennur',
      acreage REAL DEFAULT 0,
      kyc_status TEXT DEFAULT 'VERIFIED',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS security_policies (
      id INTEGER PRIMARY KEY,
      global_staff_2fa INTEGER NOT NULL DEFAULT 1,
      global_farmer_2fa INTEGER NOT NULL DEFAULT 1,
      session_timeout_min INTEGER NOT NULL DEFAULT 30,
      max_failed_logins INTEGER NOT NULL DEFAULT 5,
      lockout_min INTEGER NOT NULL DEFAULT 30,
      staff_pwd_rotation_days INTEGER NOT NULL DEFAULT 90,
      ip_guard_enabled INTEGER NOT NULL DEFAULT 1,
      passkey_webauthn_enabled INTEGER NOT NULL DEFAULT 1,
      anomaly_alerts_enabled INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS employee_id_sequences (
      district_code TEXT PRIMARY KEY,
      next_seq INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      device_label TEXT NOT NULL,
      ip_address TEXT NOT NULL,
      token_ver_issue INTEGER NOT NULL,
      last_active_at TEXT NOT NULL,
      revoked_at TEXT
    );

    CREATE TABLE IF NOT EXISTS password_reset_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      target_user_id INTEGER NOT NULL,
      initiated_by INTEGER,
      mode TEXT NOT NULL,
      reason TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS security_threat_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      event_type TEXT NOT NULL,
      ip_masked TEXT NOT NULL,
      details TEXT,
      resolved INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS plots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      farmer_code TEXT NOT NULL,
      plot_name TEXT NOT NULL,
      crop_name TEXT NOT NULL,
      variety TEXT,
      acreage REAL NOT NULL,
      stage TEXT NOT NULL,
      day_cur INTEGER DEFAULT 1,
      day_total INTEGER DEFAULT 120,
      progress_pct INTEGER DEFAULT 0,
      health TEXT DEFAULT 'Optimal',
      soil_ph REAL DEFAULT 6.5,
      moisture_pct INTEGER DEFAULT 55,
      npk_status TEXT DEFAULT 'Balanced',
      next_activity TEXT,
      is_locked INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      farmer_code TEXT NOT NULL,
      tx_date TEXT NOT NULL,
      plot_label TEXT,
      tx_type TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      amount_inr REAL NOT NULL,
      settlement_status TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS past_problems (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      farmer_code TEXT NOT NULL,
      season TEXT NOT NULL,
      year INTEGER NOT NULL,
      crop_name TEXT NOT NULL,
      problem_type TEXT NOT NULL,
      title TEXT NOT NULL,
      impact_inr REAL NOT NULL,
      recovered_inr REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL,
      is_locked INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS record_update_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      audit_code TEXT UNIQUE NOT NULL,
      farmer_code TEXT NOT NULL,
      farmer_name TEXT NOT NULL,
      target_problem_id INTEGER,
      season_crop TEXT NOT NULL,
      field_name TEXT NOT NULL,
      old_value TEXT NOT NULL,
      requested_value TEXT NOT NULL,
      reason TEXT NOT NULL,
      proof_name TEXT,
      pre_verified_by TEXT,
      status TEXT NOT NULL DEFAULT 'PENDING_REVIEW',
      admin_note TEXT,
      version INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS present_requirements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      req_code TEXT UNIQUE NOT NULL,
      farmer_code TEXT NOT NULL,
      farmer_name TEXT NOT NULL,
      village TEXT,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      quantity TEXT,
      est_cost_inr REAL NOT NULL,
      priority TEXT NOT NULL,
      status TEXT NOT NULL,
      depot_note TEXT,
      notes TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS future_goals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      farmer_code TEXT NOT NULL,
      season TEXT NOT NULL,
      recommended_crop TEXT NOT NULL,
      acreage REAL NOT NULL,
      seed_need_qtl REAL DEFAULT 0,
      fert_bags INTEGER DEFAULT 0,
      est_cost_inr REAL NOT NULL,
      est_profit_inr REAL NOT NULL,
      forecast_pct REAL DEFAULT 0,
      status TEXT DEFAULT 'PLANNED'
    );

    CREATE TABLE IF NOT EXISTS cold_storage_hubs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      hub_name TEXT UNIQUE NOT NULL,
      total_qtl REAL NOT NULL,
      booked_qtl REAL NOT NULL,
      rate_per_qtl_month REAL NOT NULL,
      discount_pct REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mandi_prices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      district TEXT NOT NULL,
      mandi_name TEXT NOT NULL,
      distance_km REAL NOT NULL,
      freight_qtl REAL NOT NULL,
      commodity TEXT NOT NULL,
      variety TEXT,
      arrivals_qtl REAL NOT NULL,
      min_price REAL NOT NULL,
      max_price REAL NOT NULL,
      modal_price REAL NOT NULL,
      msp_price REAL,
      trend_pct REAL DEFAULT 0,
      data_source TEXT NOT NULL DEFAULT 'DEMO_SAMPLE',
      price_date TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS soil_samples (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sample_code TEXT UNIQUE NOT NULL,
      farmer_code TEXT NOT NULL,
      farmer_name TEXT NOT NULL,
      plot_label TEXT NOT NULL,
      lab_hub TEXT NOT NULL,
      collected_date TEXT NOT NULL,
      ph REAL,
      oc_pct REAL,
      n_kg_ha REAL,
      p_kg_ha REAL,
      k_kg_ha REAL,
      zn_ppm REAL,
      status TEXT NOT NULL,
      recommendation TEXT
    );

    CREATE TABLE IF NOT EXISTS support_tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_code TEXT UNIQUE NOT NULL,
      farmer_code TEXT NOT NULL,
      farmer_name TEXT NOT NULL,
      category TEXT NOT NULL,
      priority TEXT NOT NULL,
      source_lang TEXT NOT NULL,
      status TEXT NOT NULL,
      last_message TEXT,
      translated_text TEXT,
      reply_text TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_user_id INTEGER,
      actor_role TEXT NOT NULL,
      actor_name TEXT,
      target_user_id INTEGER,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      old_state_json TEXT,
      new_state_json TEXT,
      reason TEXT,
      ip_address TEXT NOT NULL,
      prev_hash TEXT,
      row_hash_sha256 TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    """)

    if conn.execute("SELECT COUNT(*) FROM users").fetchone()[0] == 0:
        super_pw = os.environ.get("SUPER_ADMIN_SEED_PASS", "")
        admin_pw = os.environ.get("SEED_STAFF_DEFAULT_PASS", "")
        staff_pw = os.environ.get("SEED_STAFF_DEFAULT_PASS", "")
        farm_pw = os.environ.get("SEED_FARMER_DEFAULT_PASS", "")
        ts = now_iso()

        conn.execute("INSERT INTO security_policies VALUES (1,1,1,30,5,30,90,1,1,1,?)", (ts,))
        conn.execute("INSERT INTO employee_id_sequences VALUES ('DVG', 49)")

        seed_users = [
            ("superadmin@smartkrishi.gov.in", "9845000000", "SUP-DVG-000", "S. Deshmukh", hash_password(super_pw), "SUPER_ADMIN", "en", 1, 1, 0, 0, "ACTIVE", "Davangere", "All Blocks", "HQ", 0, "VERIFIED"),
            ("kulkarni@smartkrishi.gov.in",   "9845000001", "ADM-DVG-001", "A. Kulkarni", hash_password(admin_pw), "DISTRICT_ADMIN", "en", 1, 1, 0, 0, "ACTIVE", "Davangere", "All 6 Blocks", "HQ", 0, "VERIFIED"),
            ("patil@smartkrishi.gov.in",      "9845000042", "EMP-DVG-042", "Dr. S. Patil", hash_password(staff_pw), "FIELD_OFFICER", "en", 1, 1, 0, 0, "ACTIVE", "Davangere", "Davangere Rural & Harihar", "Malebennur", 0, "VERIFIED"),
            ("gowda@smartkrishi.gov.in",      "9845000019", "EMP-DVG-019", "M. Gowda", hash_password(staff_pw), "MANDI_OPERATOR", "en", 1, 1, 0, 0, "ACTIVE", "Davangere", "Davangere APMC", "APMC Yard", 0, "VERIFIED"),
            ("naik.agro@smartkrishi.gov.in",  "9845000031", "EMP-DVG-031", "R. Naik", hash_password(staff_pw), "AGRONOMIST", "en", 1, 1, 0, 0, "ACTIVE", "Davangere", "Honnali & Channagiri", "Honnali", 0, "VERIFIED"),
            ("v.naik.farmer@gmail.com",       "9845000892", "SK-KA-2024-892", "Venkatesh Naik", hash_password(farm_pw), "FARMER", "en", 1, 1, 0, 0, "ACTIVE", "Davangere", "Davangere Rural", "Malebennur", 12.5, "VERIFIED"),
            ("savitha@demo.smartkrishi.in",   "9845000914", "SK-KA-2024-914", "Savitha Devi", hash_password(farm_pw), "FARMER", "kn", 0, 0, 0, 0, "PENDING", "Davangere", "Harihar", "Malebennur", 5.2, "OFFICER_CHECKED"),
            ("ramesh@demo.smartkrishi.in",    "9845000412", "SK-KA-2023-412", "Ramesh Gowda", hash_password(farm_pw), "FARMER", "kn", 1, 1, 0, 0, "ACTIVE", "Davangere", "Honnali", "Honnali", 8.5, "VERIFIED"),
        ]
        conn.executemany(
            """INSERT INTO users
               (email, mobile_number, username_code, full_name, password_hash, role, preferred_lang,
                is_2fa_required_override, mfa_enrolled, require_2fa_on_first_login, force_password_change,
                status, district, block_name, village, acreage, kyc_status, created_at)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            [(*u, ts) for u in seed_users],
        )

        # Plots
        conn.executemany(
            """INSERT INTO plots (farmer_code, plot_name, crop_name, variety, acreage, stage, day_cur, day_total,
               progress_pct, health, soil_ph, moisture_pct, npk_status, next_activity, is_locked)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            [
                ("SK-KA-2024-892", "Field 1", "Sona Masuri Paddy", "Pusa/Sona", 6.5, "GROWING", 68, 125, 68, "Optimal", 6.4, 62, "Balanced", "Top-dress Urea", 0),
                ("SK-KA-2024-892", "Field 2", "Hybrid Maize", "CP-333", 4.0, "GROWING", 42, 110, 35, "Irrigate Soon", 6.8, 41, "N Low", "Drip irrigation tomorrow", 0),
                ("SK-KA-2024-892", "Field 3", "Bt Cotton", "BG-II", 2.0, "GROWING", 28, 150, 19, "Good", 6.6, 55, "Good", "Early pest scout", 0),
            ],
        )

        # Transactions (reconciles cleanly: Fertilizer 32%, Labor 28%, Seeds 19%, Machinery 13%, Irrigation 8% = ₹3,18,200; Revenue = ₹8,42,500)
        conn.executemany(
            """INSERT INTO transactions (farmer_code, tx_date, plot_label, tx_type, category, description, amount_inr, settlement_status)
               VALUES (?,?,?,?,?,?,?,?)""",
            [
                ("SK-KA-2024-892", "2026-12-14", "Field 1 Paddy", "EXPENSE", "Fertilizer", "IFFCO Urea & DAP Stock", 101824, "PAID"),
                ("SK-KA-2024-892", "2026-12-10", "Field 2 Maize", "EXPENSE", "Labor", "Weeding & Harvest Labor", 89096, "PAID"),
                ("SK-KA-2024-892", "2026-10-12", "Field 1 & 2", "EXPENSE", "Seeds", "Certified Foundation Seeds", 60458, "PAID"),
                ("SK-KA-2024-892", "2026-09-22", "Field 3 Cotton", "EXPENSE", "Machinery", "Tractor Hire & Sprayer", 41366, "PAID"),
                ("SK-KA-2024-892", "2026-08-18", "Field 2 Maize", "EXPENSE", "Irrigation/Fuel", "Drip Line & Diesel", 25456, "PAID"),
                ("SK-KA-2024-892", "2026-11-28", "Field 1 Paddy", "REVENUE", "Harvest Sale", "Davangere APMC Lot #218", 492500, "SETTLED"),
                ("SK-KA-2024-892", "2026-11-15", "PM-KISAN", "REVENUE", "Subsidy", "19th Installment Credit", 2000, "SETTLED"),
                ("SK-KA-2024-892", "2026-11-04", "Field 2 Maize", "REVENUE", "Harvest Lot", "Local Buyer Settlement", 348000, "PAYMENT_PENDING"),
            ],
        )

        # Past problems (locked)
        conn.executemany(
            """INSERT INTO past_problems (farmer_code, season, year, crop_name, problem_type, title, impact_inr, recovered_inr, status, is_locked)
               VALUES (?,?,?,?,?,?,?,?,?,?)""",
            [
                ("SK-KA-2024-892", "Kharif", 2024, "Cotton", "Pest", "Bollworm Outbreak", 48200, 26000, "RESOLVED", 1),
                ("SK-KA-2024-914", "Rabi", 2024, "Onion", "Price Crash", "Price Crash & Market Glut", 65000, 0, "CLAIM_PENDING", 1),
                ("SK-KA-2024-892", "Kharif", 2023, "Paddy", "Irrigation", "Borewell Failure", 32500, 18500, "RESOLVED", 1),
                ("SK-KA-2024-892", "Rabi", 2023, "Maize", "Post-Harvest", "Post-Harvest Mold", 24000, 12000, "RESOLVED", 1),
                ("SK-KA-2024-892", "Rabi", 2022, "Wheat", "Weather", "Hailstorm Damage", 18500, 0, "PENDING_SETTLEMENT", 1),
            ],
        )

        conn.execute(
            """INSERT INTO record_update_requests
               (audit_code, farmer_code, farmer_name, target_problem_id, season_crop, field_name,
                old_value, requested_value, reason, proof_name, pre_verified_by, status, version, created_at)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            ("AUD-409", "SK-KA-2024-914", "Savitha Devi", 2, "Rabi 2024 • Onion", "recovered_inr",
             "₹0", "₹22,000", "Delayed PMFBY Payout", "claim_slip_2024.pdf", "Dr. S. Patil", "ADMIN_FINAL", 1, ts),
        )

        conn.executemany(
            """INSERT INTO present_requirements
               (req_code, farmer_code, farmer_name, village, category, title, quantity, est_cost_inr, priority, status, depot_note, notes, created_at)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            [
                ("REQ-884", "SK-KA-2024-892", "Venkatesh Naik", "Malebennur", "Inputs", "DAP Fertilizer (10 Bags)", "10 Bags", 14500, "HIGH", "PRE_VERIFIED", "Malebennur PACS: 42 Bags", "Low phosphorus in soil card", ts),
                ("REQ-883", "SK-KA-2024-892", "Venkatesh Naik", "Malebennur", "Irrigation", "Drip Pipeline Repair", "1 Lot", 4200, "MEDIUM", "SCHEDULED", "Tech assigned", "Plot 2 mainline valve", ts),
                ("REQ-882", "SK-KA-2024-892", "Venkatesh Naik", "Malebennur", "Credit", "KCC Loan Top-up Renewal", "1 App", 75000, "HIGH", "IN_REVIEW", "SBI Rural Branch", "Rabi expansion", ts),
                ("REQ-880", "SK-KA-2024-892", "Venkatesh Naik", "Malebennur", "Pest Care", "Fall Armyworm Bio-Spray", "2 L", 1800, "URGENT", "APPROVED", "PACS Token Ready", "Early whorl spot", ts),
                ("REQ-879", "SK-KA-2024-892", "Venkatesh Naik", "Malebennur", "Soil Test", "Soil pH & NPK Lab Test", "2 Samples", 500, "LOW", "COMPLETED", "KVK Davangere", "Report published", ts),
            ],
        )

        conn.executemany(
            """INSERT INTO future_goals (farmer_code, season, recommended_crop, acreage, seed_need_qtl, fert_bags, est_cost_inr, est_profit_inr, forecast_pct, status)
               VALUES (?,?,?,?,?,?,?,?,?,?)""",
            [
                ("SK-KA-2024-892", "Kharif 2027", "Turmeric (Haldi)", 2.5, 19, 10, 85000, 265000, 18.0, "PLANNED"),
                ("SK-KA-2024-914", "Kharif 2027", "Foxtail Millet / Ragi", 3.0, 5, 6, 54000, 186000, 14.0, "PLANNED"),
                ("SK-KA-2023-412", "Kharif 2027", "Tur / Pigeon Pea", 4.0, 11, 8, 88000, 216000, 12.0, "PLANNED"),
            ],
        )

        conn.executemany(
            "INSERT INTO cold_storage_hubs (hub_name, total_qtl, booked_qtl, rate_per_qtl_month, discount_pct) VALUES (?,?,?,?,?)",
            [
                ("Davangere APMC Hub", 2000, 1640, 105.88, 15.0),
                ("Harihar Agri-Park", 1500, 960, 98.0, 12.0),
                ("Ranebennur Warehouse", 1500, 800, 92.0, 10.0),
            ],
        )

        today_d = datetime.now().strftime("%Y-%m-%d")
        conn.executemany(
            """INSERT INTO mandi_prices (district, mandi_name, distance_km, freight_qtl, commodity, variety, arrivals_qtl, min_price, max_price, modal_price, msp_price, trend_pct, data_source, price_date)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            [
                ("Davangere", "Davangere APMC", 6.2, 45, "Maize", "Hybrid", 4250, 2180, 2480, 2310, 2225, 2.1, "DEMO_SAMPLE", today_d),
                ("Davangere", "Davangere APMC", 6.2, 45, "Paddy", "Sona Masuri", 4820, 2420, 2780, 2650, 2300, 3.5, "DEMO_SAMPLE", today_d),
                ("Haveri", "Ranebennur APMC", 34.0, 110, "Cotton", "Bt Long", 1920, 6900, 7450, 7420, 7121, 4.2, "DEMO_SAMPLE", today_d),
                ("Chitradurga", "Chitradurga APMC", 62.0, 145, "Onion", "Red Medium", 2180, 1300, 1680, 1420, None, -0.5, "DEMO_SAMPLE", today_d),
                ("Dharwad", "Hubli APMC", 145.0, 210, "Turmeric", "Salem", 940, 10800, 11500, 11200, None, 8.6, "DEMO_SAMPLE", today_d),
            ],
        )

        conn.executemany(
            """INSERT INTO soil_samples (sample_code, farmer_code, farmer_name, plot_label, lab_hub, collected_date, ph, oc_pct, n_kg_ha, p_kg_ha, k_kg_ha, zn_ppm, status, recommendation)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            [
                ("SL-2041", "SK-KA-2024-892", "Venkatesh Naik", "Field 2 Maize (4.0 Ac)", "KVK Davangere", "2026-12-12", 6.4, 0.62, 195, 18, 240, 0.45, "LOW_NUTRIENT_ALERT", "Apply Vermicompost 2 t/Ac + Zinc Sulphate 10 kg/Ac before next irrigation."),
                ("SL-2040", "SK-KA-2024-914", "Savitha Devi", "Plot 1 Onion (5.2 Ac)", "Harihar Soil Lab", "2026-12-10", 6.7, 0.71, 280, 22, 260, 0.80, "CARD_ISSUED", "Maintain balanced NPK split application."),
                ("SL-2039", "SK-KA-2023-412", "Ramesh Gowda", "Paddy Field (8.5 Ac)", "KVK Davangere", "2026-12-14", None, None, None, None, None, None, "AT_LAB", "Lab analysis in progress."),
            ],
        )

        conn.execute(
            """INSERT INTO support_tickets
               (ticket_code, farmer_code, farmer_name, category, priority, source_lang, status, last_message, translated_text, reply_text, created_at)
               VALUES (?,?,?,?,?,?,?,?,?,?,?)""",
            ("TKT-409", "SK-KA-2024-892", "Venkatesh Naik", "Pest", "URGENT", "kn", "URGENT_PEST",
             "ಸರ್, ನಿನ್ನೆಯಿಂದ ಹೊಲ 2ರ ಜೋಳದ ಸುಳಿಯಲ್ಲಿ ಸಣ್ಣ ರಂಧ್ರಗಳು ಕಾಣಿಸುತ್ತಿವೆ.",
             "Sir, seeing small holes in Field 2 maize whorls since yesterday.",
             "Early-stage Fall Armyworm. Spray Emamectin Benzoate 5% SG @ 0.4 g/L.", ts),
        )

        append_audit(conn, 1, "SUPER_ADMIN", "SUP-DVG-000", 2, "SEED_INIT", "SYSTEM", "BOOTSTRAP",
                     None, {"status": "demo_ready"}, "Initial Davangere demo seed", "127.0.0.1")

    conn.commit()
    conn.close()


def effective_2fa(user_row, policy_row) -> bool:
    if user_row["is_2fa_required_override"] is not None:
        return bool(user_row["is_2fa_required_override"])
    return bool(policy_row["global_farmer_2fa"] if user_row["role"] == "FARMER" else policy_row["global_staff_2fa"])


class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        return  # quiet clean stdout

    def send_json(self, code: int, payload: dict):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type, X-Step-Up-Token")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
        self.end_headers()
        self.wfile.write(body)

    def ok(self, data, msg="OK", code=200):
        self.send_json(code, {"success": True, "message": msg, "data": data, "errors": [], "timestamp": now_iso()})

    def fail(self, msg, code=400):
        self.send_json(code, {"success": False, "message": msg, "data": None, "errors": [msg], "timestamp": now_iso()})

    def read_body(self):
        n = int(self.headers.get("Content-Length", 0))
        if n <= 0:
            return {}
        return json.loads(self.rfile.read(n).decode("utf-8"))

    def current_user(self, conn):
        hdr = self.headers.get("Authorization", "")
        if not hdr.startswith("Bearer "):
            return None, None
        payload = verify_jwt(hdr[7:])
        if not payload:
            return None, None
        row = conn.execute("SELECT * FROM users WHERE id=?", (payload["sub"],)).fetchone()
        if not row or row["status"] == "SUSPENDED" or row["token_version"] != payload.get("tv"):
            return None, None
        return row, payload

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type, X-Step-Up-Token")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
        self.end_headers()

    def serve_static(self, path):
        if path in ("/", ""):
            path = "/index.html"
        target = os.path.normpath(os.path.join(WEB_DIR, path.lstrip("/")))
        if not target.startswith(WEB_DIR) or not os.path.isfile(target):
            target = os.path.join(WEB_DIR, "index.html")
        ctype = mimetypes.guess_type(target)[0] or "application/octet-stream"
        data = open(target, "rb").read()
        self.send_response(200)
        self.send_header("Content-Type", ctype + ("; charset=utf-8" if ctype.startswith(("text/", "application/javascript", "application/json")) else ""))
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def handle_api(self, method, parsed):
        path = parsed.path
        qs = parse_qs(parsed.query)
        ip = self.client_address[0]
        conn = get_conn()
        try:
            # --- AUTH ---
            if method == "POST" and path in ("/api/v1/auth/login", "/api/v1/employee/auth/login", "/api/v1/admin/auth/login"):
                b = self.read_body()
                ident = (b.get("identifier") or b.get("email") or "").strip()
                pwd = b.get("password") or ""
                otp = str(b.get("otp") or "").strip()
                u = conn.execute(
                    "SELECT * FROM users WHERE lower(email)=lower(?) OR lower(username_code)=lower(?) OR mobile_number=?",
                    (ident, ident, ident),
                ).fetchone()
                pol = conn.execute("SELECT * FROM security_policies WHERE id=1").fetchone()
                if not u or not verify_password(pwd, u["password_hash"]):
                    if u:
                        fa = u["failed_attempts"] + 1
                        locked = None
                        if fa >= pol["max_failed_logins"]:
                            locked = (datetime.now() + timedelta(minutes=pol["lockout_min"])).strftime("%Y-%m-%d %H:%M:%S")
                            conn.execute("INSERT INTO security_threat_events (user_id, event_type, ip_masked, details, created_at) VALUES (?,?,?,?,?)",
                                         (u["id"], "LOCKOUT", mask_ip(ip), "5 failed logins", now_iso()))
                            append_audit(conn, u["id"], u["role"], u["username_code"], u["id"], "LOGIN_LOCKOUT", "USER", u["username_code"], None, {"failed": fa}, "Brute-force guard", ip)
                        conn.execute("UPDATE users SET failed_attempts=?, locked_until=? WHERE id=?", (fa, locked, u["id"]))
                        conn.commit()
                    return self.fail("Invalid credentials", 401)
                if u["status"] == "SUSPENDED":
                    return self.fail("Account suspended by Administrator", 403)
                if path.startswith("/api/v1/admin/") and u["role"] not in ADMIN_ROLES:
                    return self.fail("Admin privileges required", 403)
                if path.startswith("/api/v1/employee/") and u["role"] == "FARMER":
                    return self.fail("Employee role required", 403)
                need_2fa = effective_2fa(u, pol)
                if need_2fa and not re.fullmatch(r"\d{6}", otp):
                    return self.ok({"mfaRequired": True, "usernameCode": u["username_code"], "demoHint": "Use any 6 digits in local demo mode" if DEMO_MODE else None}, "2FA_REQUIRED")
                conn.execute("UPDATE users SET failed_attempts=0, locked_until=NULL WHERE id=?", (u["id"],))
                conn.execute("INSERT INTO user_sessions (user_id, device_label, ip_address, token_ver_issue, last_active_at) VALUES (?,?,?,?,?)",
                             (u["id"], b.get("deviceLabel", "Web Browser"), mask_ip(ip), u["token_version"], now_iso()))
                token = sign_jwt({"sub": u["id"], "role": u["role"], "tv": u["token_version"], "code": u["username_code"], "stepUp": bool(need_2fa)})
                conn.commit()
                return self.ok({
                    "token": token,
                    "user": {
                        "id": u["id"], "usernameCode": u["username_code"], "fullName": u["full_name"],
                        "role": u["role"], "preferredLang": u["preferred_lang"],
                        "forcePasswordChange": bool(u["force_password_change"]),
                        "mfaRequired": need_2fa,
                    }
                }, "Login successful")

            # --- PUBLIC MARKET RATES ---
            if method == "GET" and path == "/api/v1/market/rates":
                rows = [dict(r) for r in conn.execute("SELECT * FROM mandi_prices ORDER BY mandi_name, commodity").fetchall()]
                return self.ok({"dataSource": "DEMO_SAMPLE", "rows": rows})

            # --- AUTH CHECK FOR PROTECTED ROUTES ---
            user, claims = self.current_user(conn)
            if not user:
                return self.fail("Authentication required or session revoked", 401)

            # --- FARMER: LOCKED PAST RECORD DIRECT EDIT BLOCK (403) ---
            m_pp = re.fullmatch(r"/api/v1/farmer/past-problems/(\d+)", path)
            if m_pp and method in ("PUT", "PATCH", "DELETE"):
                return self.fail("Locked past record cannot be modified directly. Submit a Request Past Record Update.", 403)

            if method == "GET" and path == "/api/v1/farmer/requirements":
                fc = qs.get("farmerCode", [user["username_code"]])[0]
                if user["role"] == "FARMER":
                    fc = user["username_code"]
                items = [dict(r) for r in conn.execute("SELECT * FROM present_requirements WHERE farmer_code=? ORDER BY id DESC", (fc,)).fetchall()]
                counts = {r["status"]: r["cnt"] for r in conn.execute("SELECT status, COUNT(*) as cnt FROM present_requirements WHERE farmer_code=? GROUP BY status", (fc,)).fetchall()}
                return self.ok({"countsByStatus": counts, "items": items})

            if method == "POST" and path == "/api/v1/farmer/requirements":
                b = self.read_body()
                rc = f"REQ-{secrets.randbelow(900)+100}"
                conn.execute(
                    """INSERT INTO present_requirements (req_code, farmer_code, farmer_name, village, category, title, quantity, est_cost_inr, priority, status, notes, created_at)
                       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""",
                    (rc, user["username_code"], user["full_name"], user["village"], b.get("category", "Inputs"),
                     b.get("title", "New Input"), b.get("quantity", "1"), float(b.get("estCostInr", 0)),
                     b.get("priority", "MEDIUM").upper(), "REQUESTED", b.get("notes", ""), now_iso()),
                )
                conn.commit()
                return self.ok({"reqCode": rc, "status": "REQUESTED"}, "Requirement submitted", 201)

            # --- ADMIN SECURITY MODULE (/api/v1/admin/security/**) ---
            if path.startswith("/api/v1/admin/"):
                if user["role"] not in ADMIN_ROLES:
                    return self.fail("Admin role required", 403)

            if method == "GET" and path == "/api/v1/admin/security/users":
                role_f = qs.get("role", ["all"])[0].lower()
                if role_f in ("employee", "employees", "staff"):
                    rows = conn.execute("SELECT * FROM users WHERE role IN ('FIELD_OFFICER','AGRONOMIST','MANDI_OPERATOR','SOIL_LAB_TECH','BLOCK_OFFICER') ORDER BY id").fetchall()
                elif role_f in ("farmer", "farmers"):
                    rows = conn.execute("SELECT * FROM users WHERE role='FARMER' ORDER BY id").fetchall()
                else:
                    rows = conn.execute("SELECT * FROM users ORDER BY id").fetchall()
                pol = conn.execute("SELECT * FROM security_policies WHERE id=1").fetchone()
                out = []
                for r in rows:
                    out.append({
                        "id": r["id"], "usernameCode": r["username_code"], "fullName": r["full_name"],
                        "role": r["role"], "status": r["status"], "blockName": r["block_name"],
                        "is2faRequiredOverride": None if r["is_2fa_required_override"] is None else bool(r["is_2fa_required_override"]),
                        "effective2fa": effective_2fa(r, pol),
                        "forcePasswordChange": bool(r["force_password_change"]),
                        "tokenVersion": r["token_version"],
                    })
                return self.ok({"roleFilter": role_f, "count": len(out), "users": out})

            if method == "GET" and path == "/api/v1/admin/security/global-policy":
                pol = dict(conn.execute("SELECT * FROM security_policies WHERE id=1").fetchone())
                return self.ok(pol)

            if method == "PATCH" and path == "/api/v1/admin/security/global-policy":
                if user["role"] != "SUPER_ADMIN":
                    return self.fail("Only Super Admin may modify global security policy", 403)
                b = self.read_body()
                pol = conn.execute("SELECT * FROM security_policies WHERE id=1").fetchone()
                if b.get("globalStaff2fa") is False and bool(pol["global_staff_2fa"]) and not claims.get("stepUp"):
                    return self.fail("Step-up 2FA verification required to disable Global Staff 2FA", 403)
                reason = (b.get("reason") or "").strip()
                if not reason:
                    return self.fail("Mandatory audit reason is required", 400)
                new_s = int(bool(b.get("globalStaff2fa", pol["global_staff_2fa"])))
                new_f = int(bool(b.get("globalFarmer2fa", pol["global_farmer_2fa"])))
                conn.execute("UPDATE security_policies SET global_staff_2fa=?, global_farmer_2fa=?, updated_at=? WHERE id=1", (new_s, new_f, now_iso()))
                append_audit(conn, user["id"], user["role"], user["username_code"], None, "UPDATE_GLOBAL_SECURITY", "SECURITY_POLICY", "1",
                             {"globalStaff2fa": bool(pol["global_staff_2fa"]), "globalFarmer2fa": bool(pol["global_farmer_2fa"])},
                             {"globalStaff2fa": bool(new_s), "globalFarmer2fa": bool(new_f)}, reason, ip)
                conn.commit()
                return self.ok({"globalStaff2fa": bool(new_s), "globalFarmer2fa": bool(new_f)}, "Global security policy updated")

            m_2fa = re.fullmatch(r"/api/v1/admin/security/users/(\d+)/2fa", path)
            if method == "PATCH" and m_2fa:
                tid = int(m_2fa.group(1))
                b = self.read_body()
                t = conn.execute("SELECT * FROM users WHERE id=?", (tid,)).fetchone()
                if not t:
                    return self.fail("User not found", 404)
                if ROLE_RANKS.get(user["role"], 0) <= ROLE_RANKS.get(t["role"], 0):
                    return self.fail(f"Privilege Guard: {user['role']} cannot modify 2FA of {t['role']}", 403)
                reason = (b.get("reason") or "Admin toggle").strip()
                ov = b.get("is2faRequiredOverride")
                ov_db = None if ov is None else (1 if ov else 0)
                conn.execute("UPDATE users SET is_2fa_required_override=? WHERE id=?", (ov_db, tid))
                append_audit(conn, user["id"], user["role"], user["username_code"], tid, "TOGGLE_2FA", "USER", t["username_code"],
                             {"override": t["is_2fa_required_override"]}, {"override": ov}, reason, ip)
                conn.commit()
                return self.ok({"userId": tid, "is2faRequiredOverride": ov}, "User 2FA updated")

            m_rst = re.fullmatch(r"/api/v1/admin/security/users/(\d+)/reset-password", path)
            if method == "POST" and m_rst:
                tid = int(m_rst.group(1))
                b = self.read_body()
                t = conn.execute("SELECT * FROM users WHERE id=?", (tid,)).fetchone()
                if not t:
                    return self.fail("User not found", 404)
                if ROLE_RANKS.get(user["role"], 0) <= ROLE_RANKS.get(t["role"], 0):
                    return self.fail(f"Privilege Guard: {user['role']} cannot reset password of {t['role']}", 403)
                reason = (b.get("reason") or "").strip()
                if not reason:
                    return self.fail("Mandatory reason note is required for password reset", 400)
                mode = "OTP_LINK" if b.get("mode") == "OTP_LINK" else "TEMP_PWD"
                new_tv = t["token_version"] + 1
                exp = (datetime.now() + timedelta(hours=24)).strftime("%Y-%m-%d %H:%M:%S")
                one_time = gen_temp_password(14)
                if mode == "TEMP_PWD":
                    conn.execute("UPDATE users SET password_hash=?, token_version=?, force_password_change=1, temp_password_expires_at=? WHERE id=?",
                                 (hash_password(one_time), new_tv, exp, tid))
                else:
                    conn.execute("UPDATE users SET token_version=?, force_password_change=1, temp_password_expires_at=? WHERE id=?",
                                 (new_tv, exp, tid))
                conn.execute("UPDATE user_sessions SET revoked_at=? WHERE user_id=? AND revoked_at IS NULL", (now_iso(), tid))
                conn.execute("INSERT INTO password_reset_events (target_user_id, initiated_by, mode, reason, expires_at, created_at) VALUES (?,?,?,?,?,?)",
                             (tid, user["id"], mode, reason, exp, now_iso()))
                append_audit(conn, user["id"], user["role"], user["username_code"], tid, "RESET_PWD", "USER", t["username_code"],
                             {"tokenVersion": t["token_version"]}, {"tokenVersion": new_tv, "mode": mode}, reason, ip)
                conn.commit()
                resp = {"targetUserId": tid, "usernameCode": t["username_code"], "mode": mode, "tokenVersion": new_tv, "expiresAt": exp}
                if mode == "TEMP_PWD":
                    resp["oneTimeTempPassword"] = one_time
                return self.ok(resp, "Password reset complete and old sessions revoked")

            if method == "GET" and path == "/api/v1/admin/security/employees/next-id":
                dc = qs.get("districtCode", ["DVG"])[0].upper()
                r = conn.execute("SELECT next_seq FROM employee_id_sequences WHERE district_code=?", (dc,)).fetchone()
                nxt = r["next_seq"] if r else 49
                return self.ok({"nextEmployeeId": f"EMP-{dc}-{nxt:03d}"})

            if method == "POST" and path == "/api/v1/admin/security/employees/create-credentials":
                b = self.read_body()
                role = (b.get("role") or "FIELD_OFFICER").upper()
                if ROLE_RANKS.get(user["role"], 0) <= ROLE_RANKS.get(role, 0):
                    return self.fail(f"Privilege Guard: cannot provision {role}", 403)
                full_name = (b.get("fullName") or "").strip()
                if not full_name:
                    return self.fail("Full name is required", 400)
                dc = (b.get("districtCode") or "DVG").upper()
                r = conn.execute("SELECT next_seq FROM employee_id_sequences WHERE district_code=?", (dc,)).fetchone()
                seq = r["next_seq"] if r else 49
                emp_code = f"EMP-{dc}-{seq:03d}"
                conn.execute("INSERT OR REPLACE INTO employee_id_sequences (district_code, next_seq) VALUES (?,?)", (dc, seq + 1))
                temp_pwd = gen_temp_password(14)
                exp = (datetime.now() + timedelta(hours=24)).strftime("%Y-%m-%d %H:%M:%S")
                req2fa = 1 if b.get("require2faOnFirstLogin", True) else 0
                fpc = 1 if b.get("forcePasswordChange", True) else 0
                cur = conn.execute(
                    """INSERT INTO users (email, mobile_number, username_code, full_name, password_hash, role,
                       is_2fa_required_override, require_2fa_on_first_login, force_password_change,
                       temp_password_expires_at, block_name, status, created_at)
                       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                    (b.get("email") or f"{emp_code.lower()}@smartkrishi.gov.in", b.get("mobile"), emp_code, full_name,
                     hash_password(temp_pwd), role, req2fa, req2fa, fpc, exp, b.get("assignedBlock", "Channagiri"), "ACTIVE", now_iso()),
                )
                uid = cur.lastrowid
                append_audit(conn, user["id"], user["role"], user["username_code"], uid, "CREATE_STAFF", "EMPLOYEE", emp_code,
                             None, {"role": role, "block": b.get("assignedBlock", "Channagiri")}, "Admin onboarding", ip)
                conn.commit()
                return self.ok({
                    "userId": uid, "employeeId": emp_code, "fullName": full_name, "role": role,
                    "oneTimeTempPassword": temp_pwd, "expiresAt": exp,
                    "require2faOnFirstLogin": bool(req2fa), "forcePasswordChange": bool(fpc),
                }, "Employee credentials created — copy temp password now (shown once).", 201)

            if method == "POST" and path == "/api/v1/admin/security/sessions/revoke-all":
                if user["role"] != "SUPER_ADMIN":
                    return self.fail("Only Super Admin may trigger Revoke All Sessions", 403)
                if not claims.get("stepUp"):
                    return self.fail("Step-up 2FA verification required", 403)
                b = self.read_body()
                cur = conn.execute("UPDATE user_sessions SET revoked_at=? WHERE revoked_at IS NULL", (now_iso(),))
                conn.execute("UPDATE users SET token_version = token_version + 1")
                append_audit(conn, user["id"], user["role"], user["username_code"], None, "REVOKE_ALL_SESSIONS", "SYSTEM", "GLOBAL",
                             None, {"sessionsRevoked": cur.rowcount}, b.get("reason", "Emergency revoke"), ip)
                conn.commit()
                return self.ok({"sessionsRevoked": cur.rowcount}, "All sessions revoked")

            if method == "GET" and path == "/api/v1/admin/future/demand":
                rows = [dict(r) for r in conn.execute(
                    """SELECT recommended_crop, COUNT(*) AS farms, SUM(acreage) AS total_acres,
                              SUM(seed_need_qtl) AS seed_qtl, SUM(fert_bags) AS fert_bags,
                              AVG(forecast_pct) AS avg_forecast_pct
                       FROM future_goals GROUP BY recommended_crop ORDER BY total_acres DESC"""
                ).fetchall()]
                return self.ok({"demand": rows})

            if method == "POST" and re.fullmatch(r"/api/v1/admin/past-audits/(\d+)/unlock", path):
                aid = int(re.fullmatch(r"/api/v1/admin/past-audits/(\d+)/unlock", path).group(1))
                b = self.read_body()
                note = (b.get("note") or "").strip()
                if not note:
                    return self.fail("Mandatory Admin verification note is required", 400)
                aud = conn.execute("SELECT * FROM record_update_requests WHERE id=?", (aid,)).fetchone()
                if not aud:
                    return self.fail("Audit request not found", 404)
                if b.get("version") is not None and int(b["version"]) != aud["version"]:
                    return self.fail("Optimistic lock conflict: record already updated", 409)
                conn.execute("UPDATE record_update_requests SET status='APPROVED', admin_note=?, version=version+1 WHERE id=?", (note, aid))
                if aud["target_problem_id"] and aud["field_name"] == "recovered_inr":
                    val = float(re.sub(r"[^0-9.]", "", aud["requested_value"]) or 0)
                    conn.execute("UPDATE past_problems SET recovered_inr=?, status='RESOLVED' WHERE id=?", (val, aud["target_problem_id"]))
                append_audit(conn, user["id"], user["role"], user["username_code"], None, "UNLOCK_RECORD", "PAST_PROBLEM",
                             aud["audit_code"], {"value": aud["old_value"]}, {"value": aud["requested_value"]}, note, ip)
                conn.commit()
                return self.ok({"auditCode": aud["audit_code"], "status": "APPROVED"}, "Locked record unlocked atomically")

            if method == "GET" and path == "/api/v1/admin/audit-logs":
                rows = [dict(r) for r in conn.execute("SELECT * FROM audit_logs ORDER BY id DESC LIMIT 100").fetchall()]
                return self.ok({"logs": rows})

            return self.fail(f"Endpoint not found: {method} {path}", 404)
        finally:
            conn.close()

    def do_GET(self):
        p = urlparse(self.path)
        if p.path.startswith("/api/"):
            return self.handle_api("GET", p)
        return self.serve_static(p.path)

    def do_POST(self):
        return self.handle_api("POST", urlparse(self.path))

    def do_PUT(self):
        return self.handle_api("PUT", urlparse(self.path))

    def do_PATCH(self):
        return self.handle_api("PATCH", urlparse(self.path))

    def do_DELETE(self):
        return self.handle_api("DELETE", urlparse(self.path))


if __name__ == "__main__":
    init_db()
    port = int(os.environ.get("PORT", 8080))
    print(f"Smart Krishi server running at http://localhost:{port}")
    print("Database:", DB_PATH)
    print("Demo mode: ON (non-production local credentials documented in README.md)")
    ThreadingHTTPServer(("0.0.0.0", port), Handler).serve_forever()
