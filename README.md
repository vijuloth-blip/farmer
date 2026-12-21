# Smart Krishi verification

The application uses the same PostgreSQL-backed accounts for the Farmer, Employee, and Admin portals. Login requires an active account, the account password, and a role valid for the selected portal. Admin security policy controls do not add an OTP step to login.

## Loading and module boundaries

- The web shell draws its role menu from `menuManifest` and verified JWT claims before loading bootstrap or tab data. `GET /api/v1/bootstrap` returns the session identity, role permissions, menu keys, and first-screen counters in one request.
- Web tab data uses short in-memory stale-while-revalidate caching. Only public market and crop-catalogue reads persist in `sessionStorage`; private account data remains memory-only. Larger portal views are loaded when their tabs open, and only adjacent menu data is prefetched.
- The Spring `bootstrap` package separates the API contract (`BootstrapReadPort`) from the PostgreSQL read adapter (`JdbcBootstrapReadAdapter`). Farmer, employee, admin and security feature code remains in its existing domain/controller modules.
- Android draws the shell from the saved JWT role before checking `/bootstrap`. Mandi rates use a Room `Flow` cache; employee inspections are saved locally and uploaded by a network-constrained WorkManager job using an idempotent client ID.
- Android uses bounded API timeouts. A cold server leaves the role shell visible while it reconnects. The Android employee app currently provides offline inspection capture and sync; other mobile views still show their existing empty states where no mobile feature is implemented.

## Local checks

- Check frontend JavaScript syntax with `node --check web-app/js/production.js`, `node --check web-app/js/admin-pages.js`, `node --check web-app/js/employee-pages.js`, `node --check web-app/js/farmer-pages.js`, and `node --check web-app/js/admin-security.js`.
- Run backend unit tests with `mvn -f backend-springboot/pom.xml test`.
- Build the backend package with `mvn -f backend-springboot/pom.xml -DskipTests package`.
- Run Android unit tests and assemble the app with `android-app/gradlew.bat :app:testDebugUnitTest :app:assembleDebug`.

## Deployment verification

- Register a Farmer and check the saved account and profile in PostgreSQL, then sign in with email and password.
- Create an Employee from Admin security controls, then sign in using the assigned Employee ID or email and password.
- Sign in to Admin with email and password.
- Reload each portal and confirm its role menu appears after the server validates the persisted token and token version.
- Confirm a Farmer request to `/api/v1/admin/**` or `/api/v1/employee/**` returns `403`, and an Employee request to `/api/v1/admin/**` returns `403`.
- On Android, sign in as Admin, Employee, and Farmer, verify the saved role shell appears before background bootstrap completes, view saved Mandi rates offline, and confirm a queued inspection is marked synced only after the API confirms it.
- Record a cold-load duration from browser navigation timing after Render has been idle, and a warm-load duration after the API is awake.
