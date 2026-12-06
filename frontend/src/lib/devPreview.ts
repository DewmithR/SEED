import { firebaseConfigured } from '../firebase';

// Dev-only preview bypass so every screen can be inspected before Firebase is set up.
// SAFETY:
//  - import.meta.env.DEV is false in `vite build` → this is always false in production.
//  - Automatically turns itself off as soon as real Firebase config exists, so it can
//    never mask a real auth problem once you add `.env`.
//  - Force it on with VITE_DEV_PREVIEW=true (dev server only) to review UI while offline.
export const devPreviewEnabled =
  import.meta.env.DEV &&
  (import.meta.env.VITE_DEV_PREVIEW === 'true' || !firebaseConfigured);
