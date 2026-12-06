# SEED Sri Lanka — web app

React + TypeScript + Vite + Tailwind. **Firebase** (Auth + Firestore + Storage) is the backend. The AI chat/diagnosis APIs are intentionally **not wired** yet; they stay in your friend's backend and are never called from this client.

> SEED — Sowing Earth, Empowering Destiny · AI-Powered, Climate-Smart Cultivation, Sustainable Growing & Farmer Verification Platform · **Grow smarter. Waste less. Harvest better.**

Original six HTML pages are preserved untouched in `reference/originals/`.

## Run it

```bash
npm install
cp .env.example .env          # fill the Firebase web config
npm run dev                   # http://localhost:5173
npm run build                 # tsc + vite build
npm run typecheck
```

### Demo mode (no Firebase needed)

If `.env` has no Firebase values, the app starts in **local preview mode**:

- Login/register are bypassed, and the dashboard opens directly.
- Data is stored in this browser's `localStorage` (plots, plans, health reports, check-ins).
- The officer portal uses seeded demo check-ins and works without an officer account.
- Add Firebase config and demo mode turns off automatically.

Demo data is reset from **Settings → Reset demo data**.

## Firebase setup (backend)

1. Create a Firebase project and add a **Web app**.
2. Enable **Authentication → Email/Password** and **Google**.
3. Create **Firestore Database** (production mode) and **Storage**.
4. Copy the web config into `.env` (`VITE_FIREBASE_*`). These are public client keys — never put a service-account key or Gemini key in the frontend.
5. Deploy the security rules:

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

The client reads the custom claim, and Firestore rules enforce the `role: officer` token claim. The UI guard is only a convenience.

### Firestore collections used

| Collection | Written by | Notes |
| --- | --- | --- |
| `users/{uid}` | client (own profile) | role is protected; officer role set server-side |
| `growing_spaces/{id}` | grower | plot, area in perches, GPS, budget (number) |
| `cultivation_plans/{id}` | grower | crop plans; `verification_status` cannot be self-updated |
| `health_investigations/{id}` | grower | photo + symptoms; AI fields reserved for backend |
| `milestone_verifications/{id}` | grower creates, officer decides | photo + GPS evidence; officers can only write decision fields |
| `crops_master`, `agro_zones` | backend/seed | read-only reference data |

No composite indexes are required for the current queries.

### Storage paths

- `health/{uid}/{id}.jpg`
- `milestones/{uid}/{id}.jpg`
- `avatars/{uid}/{file}`

`storage.rules` limits each file to 8 MB and image content types.

## What works now

- **Auth**: email/password + Google, forgot password, role tabs (UX only), real Firebase handlers, NIC/email/password validation. Google sign-in creates the grower profile automatically.
- **Dashboard** (`/dashboard`): live plots, crop plans, pending check-ins, health reports, recent activity, quick actions, add/delete crop plans.
- **Plot setup** (`/onboarding/plot`): 3-step form with area conversion (`perches/roods/acres/hectares/sqft`), space type, sunlight, soil, drainage, water source, budget in LKR, purpose, experience, weekly hours, GPS capture, district/DS/GN, optional first crop plan. Edit and delete existing spaces.
- **Plant health** (`/plant-health`): camera/photo upload, symptom checklist, notes, officer escalation, history. **No AI call** is made.
- **Milestone check-in** (`/milestone/:planId`): growth stage, live camera photo, GPS accuracy, distance to plot, notes, history and officer decision.
- **Officer portal** (`/officer`): role-gated queue, pending/approved/flagged filters, photo, GPS distance, map link, approve/flag with notes.
- **Settings** (`/settings`): profile, district/DS/GN/AGA, preferences, area unit, notifications, JSON data export, sign out, demo reset.
- **Animated background**: automatic day/night/rain scene (sun, moon, stars, birds, rain, hills, paddy fields) on every page. No manual weather selector.
- **English-only UI** as requested.

## AI backend (not wired)

`src/firebase.ts` exports `apiBaseUrl` for the friend's backend, but **nothing calls it yet**. The app makes no AI requests, no Gemini key exists here, and plant-health/milestone records are saved without AI fields.

When the backend contract is ready, the intended endpoints are:
`/ai/recommend-crops`, `/ai/cultivation-plan`, `/ai/chat`, `/ai/plant-health`, `/ai/onboarding`, `/verification/milestone`, `/officer/decision`, `/weather`, `/plots`, compost.

Still to confirm with the backend: base URL, request/response schemas, error shape, streaming, `lang`, which side writes Firestore, Gemini model, CORS and App Check. AI responses must keep uncertainty/disclaimers and must not invent chemical dosages.

## Important limitations

- **GPS distance** is computed in the browser for display. Anti-fraud distance checks must be recomputed server-side before production.
- **Milestone create** is allowed from the client so the flow works without a backend; production can move it to an Admin SDK endpoint. Rules already block self-approval and AI fields.
- **Officer district scoping** is not implemented yet; any officer can see all check-ins. Tighten in rules/backend before launch.
- Weather uses Open-Meteo + `get.geojs.io` (keyless, CORS-friendly IP lookup) with a 15-minute cache and Colombo fallback. Night is decided locally from the clock.

## Roadmap

- **Done:** auth, dashboard, plot setup, plant health records, milestone check-ins, officer review, settings, animated weather backdrop, Firestore/Storage rules.
- **Next:** AI crop recommendations and chat (friend's backend), backend-side GPS/photo verification, officer district scoping, `crops_master`/`agro_zones` seeding, advisories, compost batches, offline PWA.
