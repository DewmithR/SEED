import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createUserWithEmailAndPassword, sendEmailVerification } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, firebaseConfigured } from '../firebase';
import { BrandMark } from '../components/BrandMark';
import { WeatherAmbientLayer, useAutoWeather } from '../components/WeatherAtmosphere';
import { isValidEmail, isValidSriLankanNic, normalizeLkPhone, MIN_PASSWORD_LENGTH } from '../lib/validation';
import type { Role, UserProfile } from '../types';

const FARM_IMG = '/images/sri-lanka-paddy.jpg';

// Original AGA dropdown options (subset); real list should come from a reference collection.
const AGA_OPTIONS = [
  ['horana', 'Horana AGA Office — Kalutara District'],
  ['ingiriya', 'Ingiriya AGA Office — Kalutara District'],
  ['bandaragama', 'Bandaragama AGA Office — Kalutara District'],
  ['panadura', 'Panadura AGA Office — Kalutara District'],
  ['matugama', 'Matugama AGA Office — Kalutara District'],
  ['homagama', 'Homagama AGA Office — Colombo District'],
  ['kandy', 'Kandy Four Gravets AGA Office — Kandy District'],
  ['kurunegala', 'Kurunegala AGA Office — Kurunegala District'],
] as const;

export default function Register() {
  const navigate = useNavigate();
  useAutoWeather();

  const [role, setRole] = useState<Role>('grower');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [nic, setNic] = useState('');
  const [phone, setPhone] = useState('');
  const [agaOffice, setAgaOffice] = useState<string>(AGA_OPTIONS[0][0]);
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const officerMode = role === 'officer';

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (officerMode) {
      setError('Agrarian Officer accounts are provisioned by an administrator.');
      return;
    }
    if (!username.trim()) return setError('Please choose a username.');
    if (!isValidEmail(email)) return setError('Please enter a valid email address.');
    if (!isValidSriLankanNic(nic)) return setError('Enter a valid Sri Lankan NIC (9 digits + V/X, or 12 digits).');
    if (password.length < MIN_PASSWORD_LENGTH) return setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);

    setBusy(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const uid = cred.user.uid;

      // NOTE: role is hard-coded 'grower'. Officer role must be assigned server-side
      // (Firebase custom claims + users/{uid}.role by your backend). Never trust client role.
      const profile: Omit<UserProfile, 'id'> = {
        full_name: username.trim(), // original form has no separate full-name field
        username: username.trim(),
        role: 'grower',
        preferred_lang: 'en',
        nic: nic.trim().toUpperCase(),
        aga_office: agaOffice,
        created_at: serverTimestamp() as UserProfile['created_at'],
      };
      if (phone.trim()) profile.phone = normalizeLkPhone(phone); // Firestore rejects `undefined`
      await setDoc(doc(db, 'users', uid), { id: uid, ...profile });

      // Optional; backend can require verified email before officer actions.
      try {
        await sendEmailVerification(cred.user);
      } catch {
        /* non-fatal */
      }

      navigate('/onboarding/plot', { replace: true });
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/email-already-in-use') setError('That email is already registered.');
      else if (code === 'auth/weak-password') setError('Password is too weak.');
      else if (code === 'auth/invalid-email') setError('Please enter a valid email address.');
      else setError('Could not create your account. Please try again.');
    } finally {
      setBusy(false);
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

      </header>

      {/* Main Split Auth Layout */}
      <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left 7 Columns: Registration Form */}
        <section className="lg:col-span-7 flex flex-col gap-5 max-w-xl w-full mx-auto">
          <div className="flex flex-col gap-1.5">
            <h1 className="font-headline text-headline-lg text-ink text-balance">Create your SEED account</h1>
            <p className="font-body text-body-md text-ink-muted">
              Register with your Sri Lankan NIC and local AGA office to unlock tailored crop plans and subsidy verification.
            </p>
          </div>

          {!firebaseConfigured && (
            <div className="px-4 py-3 rounded-2xl bg-amber-tint text-on-amber-tint text-label-md font-body border border-amber-solid">
              Firebase isn't configured. Copy <code>.env.example</code> → <code>.env</code> and fill in your project values.
            </div>
          )}

          {/* Role Switcher */}
          <div role="tablist" aria-label="Account role" className="grid grid-cols-2 rounded-full bg-surface-soft border border-outline-subtle p-1">
            <button
              type="button"
              role="tab"
              aria-selected={!officerMode}
              onClick={() => setRole('grower')}
              className={`py-2 rounded-full font-body text-label-md transition-colors ${!officerMode ? 'bg-leaf text-on-leaf' : 'text-ink-muted hover:text-ink'}`}
            >
              Grower / Farmer
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={officerMode}
              onClick={() => setRole('officer')}
              className={`py-2 rounded-full font-body text-label-md transition-colors ${officerMode ? 'bg-leaf text-on-leaf' : 'text-ink-muted hover:text-ink'}`}
            >
              Agrarian Officer
            </button>
          </div>

          {officerMode ? (
            <div className="px-4 py-4 rounded-2xl bg-surface-soft border border-outline-subtle text-body-md text-ink-muted font-body">
              Agrarian Officer accounts are <strong className="text-ink">provisioned by an administrator</strong> (assigned the
              <code> officer</code> role server-side via Firebase custom claims). Contact your Agrarian Service Center for officer access.
            </div>
          ) : (
            <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
              {/* Row 1: Username & Email */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="username" className="font-body text-label-md text-ink">Username</label>
                  <input id="username" type="text" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="e.g. nimal_horana" className="w-full px-4 py-2.5 rounded-xl bg-surface-soft border border-outline-subtle text-body-md text-ink placeholder:text-ink-muted focus:border-leaf focus:ring-leaf" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="email" className="font-body text-label-md text-ink">Email</label>
                  <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="e.g. nimal@seed.lk" className="w-full px-4 py-2.5 rounded-xl bg-surface-soft border border-outline-subtle text-body-md text-ink placeholder:text-ink-muted focus:border-leaf focus:ring-leaf" />
                </div>
              </div>

              {/* Row 2: NIC & Phone Number */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="nic" className="font-body text-label-md text-ink">NIC number</label>
                  <input id="nic" type="text" value={nic} onChange={(e) => setNic(e.target.value)} placeholder="e.g. 199124501823 or 912451823V" className="w-full px-4 py-2.5 rounded-xl bg-surface-soft border border-outline-subtle font-mono text-body-md text-ink placeholder:font-body placeholder:text-ink-muted focus:border-leaf focus:ring-leaf" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="phone" className="font-body text-label-md text-ink">Phone number</label>
                  <input id="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="e.g. +94 77 452 8190" className="w-full px-4 py-2.5 rounded-xl bg-surface-soft border border-outline-subtle font-mono text-body-md text-ink placeholder:font-body placeholder:text-ink-muted focus:border-leaf focus:ring-leaf" />
                </div>
              </div>

              {/* Row 3: What is your AGA office? */}
              <div className="flex flex-col gap-1.5">
                <label htmlFor="aga-office" className="font-body text-label-md text-ink">What is your AGA office?</label>
                <select id="aga-office" value={agaOffice} onChange={(e) => setAgaOffice(e.target.value)} className="w-full px-4 py-2.5 rounded-xl bg-surface-soft border border-outline-subtle text-body-md text-ink focus:border-leaf focus:ring-leaf">
                  {AGA_OPTIONS.map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>

              {/* Row 4: Password */}
              <div className="flex flex-col gap-1.5">
                <label htmlFor="password" className="font-body text-label-md text-ink">Password</label>
                <div className="relative">
                  <input id="password" type={showPw ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder={`Create a strong password (min. ${MIN_PASSWORD_LENGTH} characters)`} className="w-full px-4 py-2.5 pr-11 rounded-xl bg-surface-soft border border-outline-subtle text-body-md text-ink placeholder:text-ink-muted focus:border-leaf focus:ring-leaf" />
                  <button type="button" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? 'Hide password' : 'Show password'} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink p-1">
                    <span className="material-symbols-outlined text-[18px]">{showPw ? 'visibility_off' : 'visibility'}</span>
                  </button>
                </div>
              </div>

              {error && <p className="text-body-md text-red-alert font-body">{error}</p>}

              <button type="submit" disabled={busy} className="w-full py-3 rounded-full bg-ink text-on-ink font-body text-title-md hover:opacity-90 transition-opacity mt-1 disabled:opacity-60">
                {busy ? 'Creating account…' : 'Create SEED Account'}
              </button>
            </form>
          )}

          <p className="font-body text-body-md text-ink-muted text-center">
            Already have an account?{' '}
            <Link to="/login" className="text-leaf font-semibold hover:underline">Sign in</Link>
          </p>
        </section>

        {/* Right 5 Columns: Sri Lanka Cultivation Visual Panel */}
        <div className="lg:col-span-5 relative rounded-3xl overflow-hidden border border-outline-subtle min-h-[540px] hidden lg:flex flex-col justify-end">
          <img src={FARM_IMG} alt="Aerial view of Sri Lankan smallholder farm plots" className="w-full h-full object-cover absolute inset-0" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink/90 via-ink/35 to-transparent" />
          <div className="relative z-10 p-7 flex flex-col gap-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-leaf-tint text-on-leaf-tint font-body text-label-md w-fit">
              <span className="material-symbols-outlined text-[14px]" style={{ fontVariationSettings: "'FILL' 1" }} aria-hidden="true">
                verified_user
              </span>
              AGA Office &amp; NIC Verified
            </span>
            <h2 className="font-headline text-headline-md text-on-ink text-balance">Connect directly with your Agrarian Service Center.</h2>
            <p className="font-body text-body-md text-on-ink/90">
              Your NIC and AGA office link your plot to regional fertilizer grants, flood alerts, and verified active grower badges.
            </p>
          </div>
        </div>
      </main>

      <WeatherAmbientLayer />
    </div>
  );
}
