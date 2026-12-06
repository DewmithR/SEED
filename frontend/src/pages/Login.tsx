import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth';
import { auth, firebaseConfigured } from '../firebase';
import { BrandMark } from '../components/BrandMark';
import { WeatherAmbientLayer, useAutoWeather } from '../components/WeatherAtmosphere';
import { devPreviewEnabled } from '../lib/devPreview';
import type { Role } from '../types';

const FARM_IMG = '/images/sri-lanka-paddy.jpg';

function friendlyAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email or password.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in was cancelled.';
    case 'auth/network-request-failed':
      return 'Network error. Check your connection.';
    default:
      return 'Could not sign in. Please try again.';
  }
}

export default function Login() {
  const navigate = useNavigate();
  useAutoWeather();

  const [role, setRole] = useState<Role>('grower'); // UX only; real role = Firebase custom claim
  const [email, setEmail] = useState('nimal.horana@seed.lk');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }
    setBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function onGoogle() {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function onForgotPassword() {
    setError(null);
    setNotice(null);
    if (!email.trim()) {
      setError('Enter your email above, then tap "Forgot password?".');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setNotice('Password reset email sent. Check your inbox.');
    } catch (err) {
      setError(friendlyAuthError(err));
    }
  }

  return (
    <div className="relative isolate text-ink font-body antialiased min-h-[100dvh] flex flex-col">
      {/* Minimal Auth Top Bar */}
      <header className="relative z-10 px-6 md:px-10 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-3">
          <BrandMark />
          <span className="font-headline text-headline-md text-ink">SEED Sri Lanka</span>
        </Link>
        {devPreviewEnabled && (
          <Link to="/dashboard" className="text-label-md font-semibold text-leaf hover:underline">
            Open preview dashboard →
          </Link>
        )}
      </header>

      {/* Main Split Auth Layout */}
      <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left 6 Columns: Sign-In Form */}
        <section className="lg:col-span-6 flex flex-col gap-6 max-w-md w-full mx-auto">
          <div className="flex flex-col gap-2">
            <h1 className="font-headline text-headline-lg text-ink text-balance">Welcome back to SEED</h1>
            <p className="font-body text-body-md text-ink-muted">
              Sign in to manage your growing spaces, daily care tasks, and subsidy verification.
            </p>
          </div>

          {!firebaseConfigured && (
            <div className="px-4 py-3 rounded-2xl bg-amber-tint text-on-amber-tint text-label-md font-body border border-amber-solid">
              Firebase isn't configured. Copy <code>.env.example</code> → <code>.env</code> and fill in your project values.
            </div>
          )}

          {/* Role Switcher (UX only — role is granted server-side) */}
          <div role="tablist" aria-label="Account role" className="grid grid-cols-2 rounded-full bg-surface-soft border border-outline-subtle p-1">
            <button
              type="button"
              role="tab"
              aria-selected={role === 'grower'}
              onClick={() => setRole('grower')}
              className={`py-2 rounded-full font-body text-label-md transition-colors ${role === 'grower' ? 'bg-leaf text-on-leaf' : 'text-ink-muted hover:text-ink'}`}
            >
              Grower / Farmer
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={role === 'officer'}
              onClick={() => setRole('officer')}
              className={`py-2 rounded-full font-body text-label-md transition-colors ${role === 'officer' ? 'bg-leaf text-on-leaf' : 'text-ink-muted hover:text-ink'}`}
            >
              Agrarian Officer
            </button>
          </div>

          <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="email" className="font-body text-label-md text-ink">
                Phone number or email
              </label>
              <input
                id="email"
                type="text"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. 077 123 4567 or name@example.lk"
                className="w-full px-4 py-2.5 rounded-xl bg-surface-soft border border-outline-subtle text-body-md text-ink placeholder:text-ink-muted focus:border-leaf focus:ring-leaf"
              />
              {/* NOTE: email+password + Google are wired. Phone-number login needs Firebase Phone
                  auth or a backend phone→email mapping; not enabled in M1. */}
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="password" className="font-body text-label-md text-ink">
                  Password
                </label>
                <button type="button" onClick={onForgotPassword} className="font-body text-label-md text-leaf hover:underline">
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <input
                  id="password"
                  type={showPw ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-2.5 pr-11 rounded-xl bg-surface-soft border border-outline-subtle text-body-md text-ink focus:border-leaf focus:ring-leaf"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink p-1"
                >
                  <span className="material-symbols-outlined text-[18px]">{showPw ? 'visibility_off' : 'visibility'}</span>
                </button>
              </div>
            </div>

            {error && <p className="text-body-md text-red-alert font-body">{error}</p>}
            {notice && <p className="text-body-md text-leaf font-body">{notice}</p>}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-full bg-ink text-on-ink font-body text-title-md hover:opacity-90 transition-opacity mt-1 disabled:opacity-60"
            >
              {busy ? 'Signing in…' : 'Sign in to SEED'}
            </button>

            <div className="flex items-center gap-3 py-1">
              <span className="flex-1 h-px bg-outline-subtle" />
              <span className="font-body text-label-md text-ink-muted">or</span>
              <span className="flex-1 h-px bg-outline-subtle" />
            </div>

            <button
              type="button"
              onClick={onGoogle}
              disabled={busy}
              className="w-full py-2.5 px-4 rounded-full bg-surface-soft border border-outline-subtle text-ink font-body text-label-md hover:bg-surface-muted transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-[18px] text-leaf" aria-hidden="true">
                passkey
              </span>
              Continue with Google
              {/* "Gov LK ID" would need a backend OIDC integration; not native Firebase. */}
            </button>
          </form>

          <p className="font-body text-body-md text-ink-muted text-center">
            New grower?{' '}
            <Link to="/register" className="text-leaf font-semibold hover:underline">
              Pin your plot &amp; create account
            </Link>
          </p>
        </section>

        {/* Right 6 Columns: Sri Lanka Cultivation Visual Panel */}
        <div className="lg:col-span-6 relative rounded-3xl overflow-hidden border border-outline-subtle min-h-[520px] hidden lg:flex flex-col justify-end">
          <img src={FARM_IMG} alt="Aerial view of Sri Lankan smallholder farm plots" className="w-full h-full object-cover absolute inset-0" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink/90 via-ink/35 to-transparent" />
          <div className="relative z-10 p-8 flex flex-col gap-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-leaf-tint text-on-leaf-tint font-body text-label-md w-fit">
              <span className="material-symbols-outlined text-[14px]" style={{ fontVariationSettings: "'FILL' 1" }} aria-hidden="true">
                verified
              </span>
              Sustainability &amp; Government Digitalisation
            </span>
            <h2 className="font-headline text-headline-md text-on-ink text-balance">Grow smarter. Waste less. Harvest better.</h2>
            <p className="font-body text-body-md text-on-ink/90">
              Mapped to Sri Lanka's 46 Agro-Ecological Sub-Regions with 14-day flood alerts, LKR blueprints, and GPS-verified subsidy check-ins.
            </p>
          </div>
        </div>
      </main>

      <WeatherAmbientLayer />
    </div>
  );
}
