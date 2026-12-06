import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import { auth } from '../firebase';
import { useAuth } from '../auth/AuthProvider';
import { BrandMark } from './BrandMark';
import { WeatherAmbientLayer, useAutoWeather } from './WeatherAtmosphere';
import { demoDataMode } from '../lib/data';
import { initials } from '../lib/format';

interface NavItem {
  to: string;
  label: string;
  icon: string;
}

const BASE_LINKS: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: 'space_dashboard' },
  { to: '/assistant', label: 'AI assistant', icon: 'forum' },
  { to: '/onboarding/plot', label: 'My plots', icon: 'landscape' },
  { to: '/plant-health', label: 'Plant health', icon: 'health_and_safety' },
  { to: '/settings', label: 'Settings', icon: 'settings' },
];

interface AppShellProps {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  actions?: ReactNode;
  children: ReactNode;
  wide?: boolean;
}

export function AppShell({ title, subtitle, eyebrow, actions, children, wide }: AppShellProps) {
  useAutoWeather();
  const { user, role } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  const links = [
    ...BASE_LINKS,
    ...(role === 'officer' || demoDataMode
      ? [{ to: '/officer', label: 'Officer', icon: 'verified_user' }]
      : []),
  ];

  async function onSignOut() {
    setBusy(true);
    try {
      await signOut(auth);
    } catch {
      // auth may not be configured; still leave the app
    } finally {
      setBusy(false);
      navigate('/login', { replace: true });
    }
  }

  const displayName = user?.displayName || user?.email || (demoDataMode ? 'Demo grower' : '');
  const officerPreview = demoDataMode && role !== 'officer';

  return (
    <div className="relative isolate text-ink font-body antialiased min-h-[100dvh] flex flex-col">
      <header className="sticky top-0 z-30 border-b border-outline-subtle app-header-bar">
        <div className={`mx-auto w-full ${wide ? 'max-w-7xl' : 'max-w-6xl'} px-4 md:px-8`}>
          <div className="flex items-center justify-between gap-3 py-3">
            <Link to="/dashboard" className="flex items-center gap-2.5 shrink-0">
              <BrandMark size="w-9 h-9" />
              <span className="hidden sm:flex flex-col leading-tight">
                <span className="font-headline text-title-md text-ink">SEED Sri Lanka</span>
                <span className="text-[10px] uppercase tracking-[0.18em] text-ink-muted">
                  Grow smarter
                </span>
              </span>
            </Link>

            <nav aria-label="Main" className="hidden lg:flex items-center gap-1">
              {links.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  className={({ isActive }) =>
                    `px-3 py-2 rounded-full text-label-md font-body transition-colors ${
                      isActive
                        ? 'bg-ink text-on-ink'
                        : 'text-ink-muted hover:text-ink hover:bg-surface-soft'
                    }`
                  }
                >
                  {link.label}
                </NavLink>
              ))}
            </nav>

            <div className="flex items-center gap-2">
              <div className="hidden sm:flex items-center gap-2 rounded-full border border-outline-subtle bg-surface-soft px-2.5 py-1.5">
                <span className="w-7 h-7 rounded-full bg-leaf-dark text-on-leaf grid place-items-center text-[11px] font-semibold">
                  {initials(displayName)}
                </span>
                <span className="text-label-md text-ink max-w-[150px] truncate">
                  {displayName || 'Preview'}
                  {officerPreview ? ' · preview' : role === 'officer' ? ' · officer' : ''}
                </span>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                disabled={busy}
                className="btn-ghost px-3 py-2"
                title="Sign out"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  logout
                </span>
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </div>
          </div>

          <nav aria-label="Main mobile" className="lg:hidden flex items-center gap-1 overflow-x-auto pb-2.5">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  `px-3 py-1.5 rounded-full text-label-md font-body whitespace-nowrap transition-colors ${
                    isActive
                      ? 'bg-ink text-on-ink'
                      : 'text-ink-muted border border-outline-subtle bg-surface-soft'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      {demoDataMode && (
        <div className="relative z-20 bg-amber-tint text-on-amber-tint border-b border-amber-solid/40 text-center text-label-md font-body px-4 py-1.5">
          Preview mode · data is saved in this browser only. Add your Firebase <code>.env</code> for live accounts and sync.
          {demoDataMode && (
            <span className="hidden md:inline"> Officer queue uses demo records.</span>
          )}
        </div>
      )}

      <main className={`relative z-10 flex-1 w-full mx-auto ${wide ? 'max-w-7xl' : 'max-w-6xl'} px-4 md:px-8 py-6 md:py-8`}>
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div className="min-w-0">
            {eyebrow && (
              <p className="text-label-md uppercase tracking-[0.16em] text-leaf mb-1">{eyebrow}</p>
            )}
            <h1 className="font-headline text-headline-lg text-ink truncate">{title}</h1>
            {subtitle && <p className="text-body-md text-ink-muted mt-1 max-w-2xl">{subtitle}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
        {children}
      </main>

      <footer className="relative z-10 border-t border-outline-subtle/70">
        <div className={`mx-auto w-full ${wide ? 'max-w-7xl' : 'max-w-6xl'} px-4 md:px-8 py-4 flex flex-wrap items-center justify-between gap-2 text-label-md text-ink-muted`}>
          <span>SEED Sri Lanka · Sowing Earth, Empowering Destiny</span>
          <span>
            {demoDataMode
              ? 'Local preview'
              : role === 'officer'
                ? 'Officer account'
                : 'Grower account'}
          </span>
        </div>
      </footer>

      <WeatherAmbientLayer />
    </div>
  );
}
