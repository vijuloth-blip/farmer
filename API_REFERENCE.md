# SMART KRISHI — REST API Reference (`/api/v1/`)

All responses use the consistent JSON envelope:
```json
{
  "success": true,
  "message": "OK",
  "data": {},
  "errors": [],
  "timestamp": "2026-12-20 12:45:00"
}
```

## Authentication Endpoints
* `POST /api/v1/auth/login` — Farmer sign-in (returns `2FA_REQUIRED` if effective 2FA is active without 6-digit `otp`).
* `POST /api/v1/employee/auth/login` — Staff login (blocks `FARMER` role with HTTP `403`).
* `POST /api/v1/admin/auth/login` — Admin login (blocks non-Admin roles with HTTP `403`).

## Public Market Feed
* `GET /api/v1/market/rates?commodity=` — Returns verified APMC rates with a recorded source (`UNVERIFIED`, `OFFICER_ENTRY`, `ADMIN_SYNCED`, or `LIVE_AGMARKNET`). No rate is shown until a source publishes it.

## Farmer Portal Endpoints (Role: `FARMER`)
* `GET /api/v1/farmer/requirements` — Returns `countsByStatus` (single-source GROUP BY) and farmer's own rows.
* `POST /api/v1/farmer/requirements` — Submits a new present-season requirement (`status=REQUESTED`).
* `PUT|PATCH|DELETE /api/v1/farmer/past-problems/{id}` — Always returns HTTP **`403`** (audit-locked).

## Employee Portal Endpoints (Roles: Staff / Officer / Admin)
* `POST /api/v1/employee/requests/{id}/verify` — Pre-verify (`FORWARD` → `PRE_VERIFIED` or `HOLD` → `HOLD_INFO`); writes `audit_logs`.

## Admin Governance Endpoints (Roles: `DISTRICT_ADMIN`, `SUPER_ADMIN`)
* `POST /api/v1/admin/past-audits/{id}/unlock` — Atomic locked-record unlock; requires non-empty `note` and matching optimistic-lock `version` (`409` on conflict).
* `GET /api/v1/admin/future/demand` — Single SQL `GROUP BY recommended_crop` query powering both chart & table.
* `GET /api/v1/admin/audit-logs` — Read-only append-only SHA-256 hash-chained audit trail (NO `PUT` or `DELETE` routes exist).

## Admin Security & 2FA Module (`/api/v1/admin/security/**`)
* `GET /api/v1/admin/security/users?role=all|employee|farmer` — Strict SQL role filter.
* `GET /api/v1/admin/security/global-policy` — Read active `security_policies` row.
* `PATCH /api/v1/admin/security/global-policy` — Super Admin only (`403` otherwise); requires step-up 2FA to disable Global Staff 2FA + mandatory `reason`.
* `PATCH /api/v1/admin/security/users/{id}/2fa` — Sets `is_2fa_required_override` (`true`/`false`/`null`); enforces Privilege Guard (`actor_rank > target_rank`).
* `POST /api/v1/admin/security/users/{id}/reset-password` — Mode `OTP_LINK` or `TEMP_PWD` (24h, returned once); bumps `token_version` & revokes `user_sessions`; requires `reason`.
* `GET /api/v1/admin/security/employees/next-id?districtCode=DVG` — Previews next sequential ID (`EMP-DVG-049`).
* `POST /api/v1/admin/security/employees/create-credentials` — Creates staff account (`201 Created`) with unique `EMP-XXX-NNN` and 14-char CSPRNG temp password returned **once**.
* `POST /api/v1/admin/security/sessions/revoke-all` — Super Admin + step-up 2FA only; kills every active JWT immediately.
* `GET /api/v1/admin/security/threats` — Returns recent threat events, 30d resets, and open threat count.

### Sign-in interaction question
For the Android and real web sign-in screens, fetch `GET /api/v1/auth/login-question`. Use the returned `data.id`, `data.left`, and `data.right` to display the addition question. Include `questionId` and the answer as string `mathAnswer` when posting to any of the Farmer, Employee, or Admin login endpoints. An expired or incorrect question returns HTTP 422; obtain a fresh one. The server still applies its existing credential, role, and authenticator requirements.
