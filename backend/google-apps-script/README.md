# OPEN LOOP — Google Apps Script Backend Blueprint

This directory prepares OPEN LOOP for its approved zero-paid-database backend:

- **Google Apps Script** (Web App API, auth, RBAC, PayPal verification, webhooks, email dispatch via `MailApp`)
- **Google Sheets** (canonical relational-style tables defined in `src/services/database/schema.js`)
- **Google Drive** (profile and property image uploads)

> **Important:** This backend is **not yet deployed or connected**. The frontend currently operates in `local_demo` mode using `localStorage` and `sessionStorage`.

## Setup Steps (When Ready for Cloud Deployment)

1. Create a Google Sheet and copy its **Spreadsheet ID**.
2. Create a Google Drive folder for uploaded images and copy its **Folder ID**.
3. Create a Google Apps Script project attached to the Sheet and paste `Code.gs.template` into `Code.gs`.
4. Add secrets exclusively inside **Project Settings → Script Properties**:
   - `SPREADSHEET_ID`
   - `DRIVE_UPLOAD_FOLDER_ID`
   - `PAYPAL_CLIENT_ID` *(sandbox first)*
   - `PAYPAL_CLIENT_SECRET` *(never commit or put in frontend JS)*
   - `PAYPAL_WEBHOOK_ID`
   - `PAYPAL_ENV` (`sandbox` or `live`)
   - `TOKEN_SECRET`
5. Run `setupSheets()` once to generate all 18 canonical sheets with exact headers.
6. Implement the `TODO` handlers for auth, RBAC, PayPal Orders v2 capture/webhook verification, and `MailApp` emails.
7. Deploy as a **Web App** (`Execute as: Me`, appropriate access policy) and paste the resulting `https://script.google.com/macros/s/.../exec` URL into **Super Admin → Finance & PayPal → Google Apps Script Web App URL**.

## Security Requirements Before Going Live

- Enforce RBAC and resource ownership checks server-side on every endpoint.
- Never return landlord private phone numbers unless server verifies `contactLandlordPrice === 0` OR a `VERIFIED` payment grant exists.
- Verify PayPal webhooks and capture responses directly with PayPal REST APIs before marking payments `Verified`.
- Add server-side rate limiting (e.g., via `CacheService`) for login, signup, password resets, and payment creation.
- Never store plaintext passwords, banking PINs, OTPs, or PayPal client secrets in Google Sheets.
