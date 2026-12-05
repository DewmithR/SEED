import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { BrandMark } from '../components/BrandMark';
import { AppNav } from '../components/AppNav';
import { WeatherAmbientLayer, useAutoWeather } from '../components/WeatherAtmosphere';
import { devPreviewEnabled } from '../lib/devPreview';

export default function Placeholder({ title, note }: { title: string; note?: string }) {
  const { user, role } = useAuth();
  useAutoWeather();
  return (
    <div className="relative isolate text-ink font-body antialiased min-h-[100dvh] flex flex-col">
      <header className="relative z-10 px-6 md:px-10 py-4 flex flex-col gap-3 border-b border-outline-subtle app-header-bar">
        <div className="flex items-center justify-between gap-4">
          <Link to="/dashboard" className="flex items-center gap-3">
            <BrandMark />
            <span className="font-headline text-headline-md text-ink">SEED Sri Lanka</span>
          </Link>
          <div className="flex items-center gap-3 text-label-md text-ink-muted font-body">
            <span className="hidden sm:inline">{user?.email ?? (devPreviewEnabled ? 'preview mode' : '')}{role === 'officer' ? ' · officer' : ''}</span>
            <Link to="/login" className="text-leaf hover:underline">Sign in</Link>
          </div>
        </div>
        <AppNav />
      </header>

      {devPreviewEnabled && (
        <div className="relative z-10 px-6 py-2 bg-amber-tint text-on-amber-tint border-b border-amber-solid text-label-md font-body text-center">
          Dev preview — authentication is bypassed while Firebase isn't configured. Add{' '}
          <code>.env</code> to test real sign-in.
        </div>
      )}

      <main className="relative z-10 flex-1 flex flex-col items-center justify-center gap-3 p-8 text-center">
        <h1 className="font-headline text-headline-lg text-ink">{title}</h1>
        <p className="text-body-md text-ink-muted max-w-md">{note ?? 'This screen is part of M1; it will be ported in the next milestone.'}</p>
        <Link to="/dashboard" className="mt-2 px-5 py-2.5 rounded-full bg-ink text-on-ink text-label-md font-body hover:opacity-90">
          Back to dashboard
        </Link>
      </main>
      <WeatherAmbientLayer />
    </div>
  );
}
