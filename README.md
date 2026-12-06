# SEED Sri Lanka

Sowing Earth, Empowering Destiny · AI-Powered, Climate-Smart Cultivation, Sustainable Growing & Farmer Verification Platform · **Grow smarter. Waste less. Harvest better.**

Monorepo layout:

```
frontend/   React + TypeScript + Vite + Tailwind web app (Firebase Auth/Firestore/Storage)
backend/    FastAPI backend (AI chat live; other AI/verification routes pending)
reference/  Original six HTML pages, preserved untouched
firestore.rules, storage.rules   Security rules for the Firebase project
```

The web app is functional on its own. The **AI assistant chat** is wired to the FastAPI backend, which calls Gemini with the key kept server-side. Other AI endpoints (crop recommendations, diagnosis, verification) are still future work.

## Run the frontend

```bash
cd frontend
npm install
cp .env.example .env      # fill the Firebase web config
npm run dev               # http://localhost:5173
npm run build             # tsc + vite build
npm run typecheck
```

### Demo mode (no Firebase needed)

If `frontend/.env` has no Firebase values, the app starts in **local preview mode** (dev server only):

- Login/register are bypassed and the dashboard opens directly.
- Data is stored in this browser's `localStorage` (plots, plans, health reports, check-ins, officer decisions).
- The officer portal uses seeded demo check-ins and works without an officer account.
- Adding real Firebase config turns demo mode off automatically.

Reset demo data from **Settings → Reset demo data**. Demo mode never runs in a production build.

## Firebase setup

1. Create a Firebase project and add a **Web app**.
2. Enable **Authentication → Email/Password** and **Google**.
3. Create **Firestore Database** (production mode) and **Storage**.
4. Put the web config in `frontend/.env` (`VITE_FIREBASE_*`). These are public client keys; never put a service-account key or Gemini key in the frontend.
5. Deploy the rules from the repo root:

```bash
firebase deploy --only firestore:rules,storage
```

Or paste `firestore.rules` and `storage.rules` into the Firebase console.

6. Optional: enable **App Check** before launch.

### Officer accounts

Officers are never selectable in the UI. Provision them server-side with the Firebase Admin SDK:

```js
await admin.auth().setCustomUserClaims(uid, { role: 'officer' });
await admin.firestore().doc(`users/${uid}`).set({ role: 'officer' }, { merge: true });
```

The client reads the custom claim; Firestore rules enforce `role: officer` from the token. The UI route guard is only a convenience.

### Firestore collections

| Collection | Written by | Notes |
| --- | --- | --- |
| `users/{uid}` | client (own profile) | role protected; officer role set server-side |
| `growing_spaces/{id}` | grower | plot, area in perches, GPS, budget (number) |
| `cultivation_plans/{id}` | grower | crop plans; `verification_status` cannot be self-updated |
| `health_investigations/{id}` | grower | photo + symptoms; AI fields reserved for backend |
| `milestone_verifications/{id}` | grower creates, officer decides | photo + GPS evidence; officers may only write decision fields |
| `crops_master`, `agro_zones` | backend/seed | read-only reference data |

No composite indexes are required for the current queries.

### Storage paths

- `health/{uid}/{id}.jpg`
- `milestones/{uid}/{id}.jpg`
- `avatars/{uid}/{file}`

`storage.rules` limits each file to 8 MB and image content types.

## What the frontend does

- **Auth** (`/login`, `/register`): email/password + Google, forgot password, role tabs (UX only), Sri Lankan NIC/email/password validation, officer notice. Google sign-in creates the grower profile automatically.
- **Dashboard** (`/dashboard`): live plots, crop plans, pending check-ins, health reports, recent activity, quick actions, add/delete crop plans.
- **Plot setup** (`/onboarding/plot`): 3-step form with area conversion (`perches/roods/acres/hectares/sqft`), space type, sunlight, soil, drainage, water source, budget in LKR, purpose, experience, weekly hours, GPS capture, district/DS/GN, optional first crop plan. Edit and delete existing spaces.
- **Plant health** (`/plant-health`): camera/photo upload, symptom checklist, notes, officer escalation, history. **No AI call** is made.
- **Milestone check-in** (`/milestone/:planId`): growth stage, live camera photo, GPS accuracy, distance to plot, notes, history and officer decision.
- **Officer portal** (`/officer`): role-gated queue, pending/approved/flagged filters, photo, GPS distance, map link, approve/flag with notes.
- **AI assistant** (`/assistant`): chat about crops, soil, water, pests and weather preparation. Calls the backend, keeps uncertainty, gives no chemical dosages and pushes urgent cases to the officer. In local preview without the backend it shows clearly labelled offline guidance instead of pretending to be live AI.
- **Settings** (`/settings`): profile, district/DS/GN/AGA, preferences, area unit, notifications, JSON data export, sign out, demo reset.
- **Animated background** on every page: automatic day/night/rain scene (sun/moon/stars/birds/rain, hills and paddy fields). No manual weather selector; English-only UI.

Weather is automatic: night from the local clock, rain from Open-Meteo, location from a keyless CORS-friendly IP lookup (`get.geojs.io`) with a 15-minute cache and Colombo fallback.

## AI assistant / backend

`backend/` is a FastAPI app. The chat endpoint is live:

```
POST /ai/chat
{ "message": "...", "history": [{ "role": "user", "content": "..." }], "lang": "en", "context": { "district": "Kalutara" } }
→ { "reply": "...", "model": "gemini-2.5-flash", "disclaimer": "..." }
```

Setup:

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env          # set GEMINI_API_KEY
uvicorn app.main:app --reload # http://localhost:8000
```

Then set `VITE_API_BASE_URL=http://localhost:8000` in `frontend/.env`. The browser never sees the Gemini key. The backend prompt forbids specific chemical dosages/brand mixtures and requires uncertainty and officer escalation. Without a key the endpoint returns `503`, and the frontend falls back to labelled preview guidance in dev.

`/health` reports which services are configured. Still to build: crop recommendations, cultivation plans, plant-health diagnosis, milestone verification, `/weather`, officer decisions, compost. The intended paths remain:
`/ai/recommend-crops`, `/ai/cultivation-plan`, `/ai/plant-health`, `/ai/onboarding`, `/verification/milestone`, `/officer/decision`, `/weather`, `/plots`, compost.

## Important limitations

- **GPS distance** is computed in the browser for display. Anti-fraud distance checks must be recomputed server-side before production.
- **Milestone create** is allowed from the client so the flow works without a backend; production can move it to an Admin SDK endpoint. Rules already block self-approval and AI fields.
- **Officer district scoping** is not implemented yet; any officer can see all check-ins. Tighten in rules/backend before launch.
- Frontend bundle is currently a single chunk (>500 kB) because of Firebase; code-splitting is a later optimisation.

## Roadmap

- **Done:** auth, dashboard, plot setup, plant health records, milestone check-ins, officer review, settings, animated weather backdrop, Firestore/Storage rules, AI assistant chat, backend scaffold.
- **Next:** AI crop recommendations, plant-health diagnosis, backend-side GPS/photo verification, officer district scoping, `crops_master`/`agro_zones` seeding, advisories, compost batches, offline PWA, Sinhala/Tamil.
