# Deploying Smart Krishi on Render

The previous service uses a different schema. Keep it on its existing release until the web app uses server authentication and a migration has been rehearsed on an isolated database. The browser demo can select an admin role without checking a password. Never use it with private records.

1. Review `render.new.yaml` separately from the current production Blueprint. The new API requires its own schema. Do not run the MySQL scripts against the existing PostgreSQL database.
2. **Backend API (`smart-krishi-api`):**
   * Select `render.new.yaml` as the Blueprint path for a separate staging environment (`rootDir: backend-springboot`, `runtime: docker`).
   * Set `DB_URL`, `DB_USER`, and `DB_PASS` from the new Neon PostgreSQL project. The production profile uses PostgreSQL.
   * Keep `SEED_DEMO_DATA=false` in production. With this setting the demo seeder does not create an administrator. Migrate and verify the existing administrator separately before switching traffic. Keep `SUPER_ADMIN_SEED_EMAIL` and `SUPER_ADMIN_SEED_PASS` in Render Environment.
   * Render auto-generates `JWT_SECRET`, `MFA_ENCRYPTION_KEY`, and `BACKUP_ENCRYPTION_KEY`.
   * Run `database/schema_postgresql.sql` once against the Neon database before first deploy. Do not run the MySQL schema on Neon.
3. **Frontend (`smart-krishi-web`):**
   * Create a **Static Site** pointing to `web-app/` (no build step required).
   * Add your Static Site URL to `CORS_ALLOWED_ORIGINS` on the API service.
4. **Android Release APK:**
   * Update `API_BASE_URL` in `android-app/app/build.gradle.kts` (`release` block) to your Render API URL and sign with your release keystore.
