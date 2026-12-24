# OPEN LOOP

OPEN LOOP is a global real-estate and home-services marketplace built with **HTML5, CSS3, and Vanilla JavaScript (ES Modules)** — zero build step and zero paid dependencies.

## Run Locally

1. Install Node.js 18 or newer.
2. Run `npm start` (or any static server pointing at the repo root).
   - *Note on Windows PowerShell:* if `npm.ps1` is blocked by execution policy, use `npm.cmd start` or `npx.cmd serve -l 4173 .`.
3. Open `http://localhost:4173/public/`.

## Run Automated Tests

```bash
node --test
```

## Architecture

- **`public/`** — MPA HTML entry pages:
  - `index.html`, `auth.html`, `tenant-dashboard.html`, `landlord-dashboard.html`, `service-provider-dashboard.html`, `find-house.html`, `search-results.html`, `services.html`, `saved.html`, `support.html`, `admin-dashboard.html`, `profile.html`
- **`src/config/constants.js`** — Roles, permissions, departments, currencies, categories, ticket/payment statuses, default config (`contactLandlordPrice: 0.00`).
- **`src/core/`** — `id.js` (safe UUID/ref generators) and `security.js` (HTML escaping, URL sanitization, E.164 phone & email validation, PBKDF2-SHA256 local hashing, RBAC helpers, image compression, CSV injection protection, client rate-limiter).
- **`src/geography/countries.js`** — Clean single-code international calling codes (including expanded DR, Jamaica, and Puerto Rico area codes), currencies, and country filtering.
- **`src/services/database/`** — Canonical Google Sheets `schema.js`, hardened `localAdapter.js` (with V1→V2 non-destructive migration & corruption recovery), `googleAppsScriptAdapter.js` blueprint, and unified `store.js`.
- **`src/services/auth/authService.js`** — Public registration (non-admin roles only), PBKDF2 auth, session expiry/revocation checks, logout, password recovery & email verification request hooks, and one-time local Super Admin demo setup.
- **`src/services/payments/paymentService.js`** — Reusable Contact-Landlord & Paid-Action access gate (`USD 0.00` free instant unlock; configurable fee e.g. `USD 2.00` via Super Admin), idempotency keys, PayPal readiness contract, bank transfer verification, and refund requests.
- **`src/algorithms/`** — Fixed `matching.js` property ranker and modular `intelligence.js` (**Open Loop Intelligence / OLI**: budget alternatives, location recommendations, landlord analytics, advisory fraud detection, knowledge-base support assistant, and service matching).
- **`src/modules/`** — Inline SVG `ui.js`, shared role-aware `layout.js`, and modular views under `src/modules/views/`.
- **`backend/google-apps-script/`** — Ready-to-extend Google Apps Script + Google Sheets + Google Drive template (`Code.gs.template` and `README.md`).
- **`tests/`** — Unit and integration tests using Node's built-in test runner (`node:test`).

## Important MVP / Security Notice

The current runtime operates in **`local_demo` mode** using browser `localStorage` and `sessionStorage`. It is designed for product testing, demonstrations, and UI/logic verification — **not** public production deployment. Before going live, deploy the Google Apps Script backend to enforce server-side authentication, RBAC, Drive image storage, email delivery, and PayPal capture/webhook verification.
