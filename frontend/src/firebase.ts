import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { getStorage, type FirebaseStorage } from 'firebase/storage';

// Firebase WEB config. These values are public client keys, but data is protected by
// Firestore Security Rules + Firebase Storage rules. NEVER put a service-account key
// or Gemini API key here. Sourced from VITE_* env (.env, gitignored).
const realConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

// True only when real Firebase values are present. Drives the "not configured" notice;
// the app must STILL render when this is false.
export const firebaseConfigured = Boolean(realConfig.apiKey && realConfig.projectId);

// getAuth()/getFirestore() throw SYNCHRONOUSLY on invalid/empty config — which would
// crash the whole React tree (blank page). So when not configured we initialize with a
// harmless placeholder; individual auth/DB calls will then fail at runtime and are
// caught in our handlers, instead of blanking the app.
const PLACEHOLDER_CONFIG = {
  apiKey: 'not-configured',
  authDomain: 'not-configured.firebaseapp.com',
  projectId: 'not-configured',
  storageBucket: 'not-configured.appspot.com',
  messagingSenderId: '0',
  appId: 'not-configured',
};

const firebaseConfig = firebaseConfigured ? realConfig : PLACEHOLDER_CONFIG;

export const app: FirebaseApp = initializeApp(firebaseConfig);
export const auth: Auth = getAuth(app);
export const db: Firestore = getFirestore(app);
export const storage: FirebaseStorage = getStorage(app);

// Base URL of your friend's backend (proxies Gemini). No Gemini key in the frontend.
export const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000').replace(/\/$/, '');
