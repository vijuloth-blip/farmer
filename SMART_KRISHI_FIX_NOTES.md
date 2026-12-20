# Smart Krishi project notes

- The production website is `web-app/production.html`; it signs in through the Render API.
- The API stores real accounts and records in Neon PostgreSQL. Admin bootstrap details are configured only in Render environment variables.
- There are no hardcoded user accounts, farmer records, or market prices in the production web app.
- The Android app verifies sign-in against the API. Its Farmer home reads the live request endpoint. Other mobile sections show an empty/unavailable state until connected to a live endpoint.
- Market prices remain empty until an authorized source publishes real data.
- Unit and UI tests may use isolated fixtures under test directories. They are not included in the deployed web app or used to seed production.
