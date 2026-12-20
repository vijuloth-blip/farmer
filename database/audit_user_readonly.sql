-- =====================================================================
-- Dedicated Append-Only Audit DB User (MySQL 8)
-- Run as DBA after creating schema_mysql8.sql
-- Prevents UPDATE or DELETE tampering against smart_krishi.audit_logs
-- =====================================================================

CREATE USER IF NOT EXISTS 'sk_audit_writer'@'%' IDENTIFIED BY 'CHANGE_ME_STRONG_SECRET_FROM_VAULT';
REVOKE ALL PRIVILEGES, GRANT OPTION FROM 'sk_audit_writer'@'%';
GRANT INSERT, SELECT ON smart_krishi.audit_logs TO 'sk_audit_writer'@'%';
FLUSH PRIVILEGES;

-- Application runtime user: forbid UPDATE/DELETE on audit_logs specifically
CREATE USER IF NOT EXISTS 'sk_app_user'@'%' IDENTIFIED BY 'CHANGE_ME_APP_SECRET_FROM_VAULT';
GRANT SELECT, INSERT, UPDATE, DELETE ON smart_krishi.* TO 'sk_app_user'@'%';
REVOKE UPDATE, DELETE, DROP, TRUNCATE ON smart_krishi.audit_logs FROM 'sk_app_user'@'%';
GRANT INSERT, SELECT ON smart_krishi.audit_logs TO 'sk_app_user'@'%';
FLUSH PRIVILEGES;
