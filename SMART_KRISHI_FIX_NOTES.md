# Smart Krishi local and staging test source
Baseline: GitHub commit 456715b. Keep your existing Windows copy untouched until this test copy works. This is source code, not an APK. No GitHub push or Render deployment has been made.

## Optional: start the original demo preview
Close the IntelliJ backend if it is using port 8080. In this folder, double-click START_WEB_APP.bat (requires Python 3). Open http://localhost:8080 in a private browser window. This is the Python/SQLite demo, not the Java service. The login layout is narrower-screen safe; the browser still uses demo authentication, so do not put real user records or credentials into it.

## Test Android sign-in on your own USB-connected phone
1. Stop the Python preview and start backend-springboot in IntelliJ using the local dev profile. Check http://localhost:8080/actuator/health on the laptop.
2. With USB debugging already allowed on your own phone, open a Windows PowerShell terminal and run:
   `& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" reverse tcp:8080 tcp:8080`
   If Android Studio uses a custom Android SDK location, replace the path with that SDK's platform-tools/adb.exe. If multiple devices are connected, disconnect the extras or select your phone using adb's device selector. This connects the phone's loopback to the laptop over USB; it does not expose the backend publicly.
3. Open android-app in Android Studio, select installed Java 21 for Gradle, sync, select your phone and Run. USB must remain connected for this local backend route. For the emulator, set `smartKrishiEmulator=true` in the test copy's android-app/gradle.properties before syncing.
4. Check first open, Farmer/Employee/Admin login with existing test accounts, and logout. On each relaunch, the app verifies the session with the server before displaying the portal. Staff/admin access comes from the server role, not from a local switch. Existing backend-required 2FA is not disabled. Accounts that require 2FA but are not enrolled must be set up before testing valid login. Existing Android dashboard data/actions remain demo-only and are marked as such.

## Not ready for public deployment
- A real Farmer Registration endpoint and account verification/approval flow are not implemented in this baseline. The app explains the limitation instead of creating a fake account.
- The original Python preview still uses demo authentication. The separate Spring-served frontend uses the real auth API and displays verified roles. Its browser scenarios used a mock API; real enrolled accounts and broader portal data still need staging verification.
- The existing Render service uses a different database schema. Rehearse a separate staging deployment and data migration before switching any existing URL or database. Never reuse demo secrets or seed demo data in production.

Offline inspection records are preserved but not uploaded in this update.

## One-command website and API (dev and separate Render staging)
- Open `backend-springboot` as a Maven project in IntelliJ. Run `SmartKrishiApplication` with the normal dev profile and keep the Python demo process stopped. Open `http://localhost:8080/` for the real-auth frontend; the same URL uses the Java API behind `/api/v1/`. Edit the production web files in VS Code and refresh the browser. No npm build, Live Server, CORS workaround, or second terminal is necessary.
- When running IntelliJ from a different working directory, set the JVM option `-Dsmartkrishi.web.dev-directory=<absolute-path-to-web-app>` in the run configuration. The dev fallback checks `../web-app` and `web-app` only.
- For an isolated staging service, choose `render.staging.yaml` as the Render Blueprint path. `Dockerfile.staging` builds from the repository root and packages only the real sign-in page and its assets into the Spring JAR. Configure a **new staging database**, populate approved test accounts, and keep demo seeding off. Open the staging service root and verify the role flows before pointing any live domains or APKs at it. The old Render service, database, and existing Blueprint are not replaced by this file.
- The native Android app remains a separate APK and talks to the same API. Its debug build uses USB reverse forwarding; only use a vetted HTTPS backend origin for a release APK. A Render deploy does not install or update an APK already on a phone.
- The production profile uses schema validation, not auto-creation. Prepare and validate the schema on the isolated staging database first; review DEPLOYMENT_RENDER.md. The supplied schema scripts target MySQL 8, not PostgreSQL. Do not run them against the old live database.

## Login security question and Admin Security
- The updated Android app and real web frontend ask a simple addition question on Farmer, Employee, and Admin sign-in. Start the updated Java backend before opening either client. The server issues each question, checks the answer, and discards it after one attempt. A new question is shown after a rejected attempt or a second-factor challenge. This interaction check does not verify identity or replace 2FA, password validation, account lockouts, or role checks.
- Admin Security on the real web frontend reads the server's global Farmer and Staff 2FA policies. District Admin access is read-only. Super Admin may enable a policy after providing an audit reason. Disabling required 2FA is not implemented here, and the update does not toggle any policy on install or rollout. The Android Admin page points to the real web policy editor instead of simulating a change.
- The question store is in memory, bounded, and designed for a single backend instance. Before running multiple instances, use a shared one-time challenge store and enforce request rate limits at the edge. Real SMS OTP and self-registration are not added in this update.
- Pair this source's Java backend with this source's native or web frontend. Older APKs and older browser builds do not send the new question fields and cannot sign in against this backend. Test the matched client/backend pair on staging before replacing any existing service.
