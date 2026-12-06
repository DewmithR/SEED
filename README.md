# SEED Sri Lanka — frontend (M1)

React + TypeScript + Vite + Tailwind. **Firebase** (Auth + Firestore + Storage) for data; **your backend** proxies Gemini for AI. Original six HTML pages are preserved untouched in `reference/originals/`.

> SEED — Sowing Earth, Empowering Destiny · AI-Powered, Climate-Smart Cultivation, Sustainable Growing & Farmer Verification Platform · **Grow smarter. Waste less. Harvest better.**

## Setup

```bash
npm install
cp .env.example .env          # fill Firebase web config + VITE_API_BASE_URL
npm run dev                   # http://localhost:5173
npm run build                 # tsc + vite build
npm run typecheck
```

### Firebase
- Enable **Authentication** → Email/Password + **Google**. (Phone auth is NOT enabled in M1.)
- Enable **Firestore**; deploy `firestore.rules` (draft — review with backend). `storage.rules` for photos still needed.
- Enable **Storage** for plant-health photos + milestone photos + avatars.
- Web config → `VITE_FIREBASE_*`. **Public client keys only.** Never commit a **service-account key** or **Gemini key**; admin work + AI + anti-fraud verification happen in your friend's backend (Firebase Admin SDK).
- Officer role: assigned **server-side** as a custom claim `role: 'officer'` + `users/{uid}.role`. Self-registered users are always `role: 'grower'`. `RequireRole` is UX only; rules + backend enforce.
- Seed `crops_master` (46-zone `agro_zones`, per your brief) from the backend.

## What M1 implements
- Vite + React + TS + Tailwind shell; SEED tokens; ambient weather/sky CSS carried over verbatim; shared `BrandMark`, `WeatherAtmosphere`.
- **Login** (`/login`): email+password + Google, forgot-password, show/hide, role tab (UX), English-only UI (language selector removed per request), ported 1:1. Original `onsubmit="return false"` replaced with real handlers. No prefilled password. Demo email prefill kept; phone label kept but phone login NOT wired.
- **Register** (`/register`): ported 1:1 + validation (username/email, **Sri Lankan NIC** 9+V/X or 12-digit, min-8 password), `users/{uid}` write (role `grower`, `preferred_lang: 'en'`, NIC, phone, AGA office), optional email-verification; **officer tab → admin-provisioned notice**; `budget_lkr` note for next milestone. Original mock NIC/email cleared.
- **Auth**: `AuthProvider`, `RequireAuth`, `RequireRole('officer')`, role from Firebase **custom claim**.
- Routes: `/login`, `/register`, `/dashboard`, `/onboarding/plot`, `/plant-health`, `/settings`, `/milestone/:planId`, `/officer`. Non-auth pages are placeholders for next milestones.
- `src/types.ts` Firestore model mirroring your schema; `src/lib/validation.ts` (NIC, phone, email, **perches/roods/acres/hectares/sqft→perches**); `firestore.rules` draft.

## Firebase vs. your original Supabase/Postgres+PostGIS plan (§8)
- Supabase Auth → **Firebase Auth**; RLS → **Firestore Security Rules**; tables → **Firestore collections**; timestamps → `serverTimestamp`; `uuid` → doc IDs.
- **No PostGIS.** Location = `GeoPoint` + `geohash`; **GPS `distance_from_plot_m` + anti-fraud + AI checks are computed SERVER-SIDE**; regional geo queries via geohash bounding-box + Haversine; **no native 2-field range query**. Firestore can't do Postgres aggregations for oversupply/officer counts → backend/precomputed rollups.
- Supabase Storage → **Firebase Storage**. (Originals used external `lh3.googleusercontent.com` image URLs.)
- Your note "database is Firebase" overrides the brief's Supabase recommendation; **nothing else in the frontend contract changes.**

## Backend (friend) contract — need exact shapes before wiring `seedApi`
`src/api/seedApi.ts` will POST with `Authorization: Bearer <Firebase ID token>`. Endpoints (see earlier plan): `/ai/recommend-crops`, `/ai/cultivation-plan`, `/ai/chat`, `/ai/plant-health`, `/ai/onboarding`, `/verification/milestone`, `/officer/decision`, `/weather`, `/plots`, compost. Confirm base URL, schemas, error shape, streaming, `lang`, **who writes Firestore**, Gemini model, no-dosage + sourcing guarantees, CORS, App Check. (Open-Meteo is keyless for raw weather; flood engine still backend.)
No Gemini key in the frontend; no service-account key in the repo.

## Roadmap (ordered)
- **M1 (done):** scaffold + auth + login/register + guards + rules draft + originals preserved.
- **M2:** Plot setup port + full 5.1 fields + GPS/map pin + save `growing_spaces` (`budget_lkr` number).
- **M3:** `recommend-crops` + `cultivation-plan` → `cultivation_plans` + `plan_tasks`.
- **M4:** Dashboard live reads + `/weather` + `/ai/chat`.
- **M5:** Plant-health photo AI → `health_investigations`; remove hardcoded diagnosis.
- **M6:** Milestone live-camera + GPS → `/verification/milestone`; Officer portal `/officer`.
- **Later:** composting, Sinhala/Tamil + persisted `preferred_lang`, phone auth, offline PWA, sustainability metrics.
