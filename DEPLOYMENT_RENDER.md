# Smart Krishi Render Deployment

The production application uses the Spring Boot API, Neon PostgreSQL, and the static production portal in `web-app/production.html`. The production build does not bundle local preview tools or sample records.

## API

- Root directory: `backend-springboot`
- Runtime: Docker
- Health check: `/actuator/health`
- Required environment: PostgreSQL `DB_URL`, `DB_USER`, `DB_PASS`, `JWT_SECRET`, and `MFA_ENCRYPTION_KEY`.
- Configure the administrator bootstrap values in Render. The service creates only explicitly configured administrator accounts; it does not create farmer records.
- Keep provider integrations disabled until real provider credentials and endpoints are configured.

## Web portal

- Root directory: `web-app`
- Static site build copies `production.html` to `dist/index.html` and publishes `css/` and `js/`.
- Set `CORS_ALLOWED_ORIGINS` on the API service to the exact public web origin.

## Android

The Android client uses the same API base URL. Farmer request activity is server-backed. Crop, finance, market, employee, and admin mobile sections show no records until they are connected to live API endpoints.
