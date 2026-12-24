# OPEN LOOP

OPEN LOOP is a global real-estate and home-services connection platform.

## Run locally

1. Install Node.js 18 or newer.
2. Run `npm install`.
3. Run `npm start`.
4. Open `http://localhost:4173/public/`.

The MVP uses a browser-based data adapter stored in `localStorage`. It is suitable for product demonstrations and UI testing, not permanent production storage.

## Implemented MVP flows

- Welcome and proceed flow
- Sign up and development login
- International phone format validation
- Country and city selection during sign-up and profile editing, using the supplied global city list
- Separate landlord, tenant, and service-provider dashboards
- Profile-photo uploads
- Property search by location, type, rooms, price, facilities, and free-text preferences
- Preference-weighted property ranking
- Landlord listings for cottages, full houses, rooms, shopping areas, office spaces, and land
- Transport and courier service offers for moving and delivery support
- Search results and direct WhatsApp enquiry links
- Profile editing and account deletion
- Cleaner and gardener search controls
- Free V1; payment processing is intentionally not enabled while payment options are researched

## Architecture

- `public/index.html` - welcome page
- `public/auth.html` - sign-up and login
- `public/landlord-dashboard.html` - landlord dashboard and listing form
- `public/tenant-dashboard.html` - tenant dashboard
- `public/service-provider-dashboard.html` - service-provider dashboard and transport/courier offers
- `public/find-house.html` - property preference form
- `public/search-results.html` - ranked property results
- `public/profile.html` - profile editing and photo upload
- `src/app/app.js` - router, state, and screen orchestration
- `src/modules/ui.js` - shared logo, icons, and footer
- `src/services/database/store.js` - replaceable database abstraction
- `src/algorithms/matching.js` - property ranking algorithm
- `src/styles/app.css` - responsive glassmorphism design system
- `assets/images` - replaceable application imagery
- `data/seed` - reserved for future seed and location data

## Production database

Replace `src/services/database/store.js` with a server-backed adapter for PostgreSQL, Supabase, or Firebase. Authentication and account ownership checks must be performed server-side before deploying publicly.
