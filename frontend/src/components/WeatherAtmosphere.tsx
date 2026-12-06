import { useEffect, useState } from 'react';
import { LandscapeScene } from './LandscapeScene';

export type WeatherMode = 'rain' | 'sun' | 'night';

export interface AutoWeather {
  mode: WeatherMode;
  label: string;
  place?: string;
}

// Sri Lanka fallback (Colombo) if the visitor's location can't be determined.
const FALLBACK_COORDS = { latitude: 6.9271, longitude: 79.8612 };
const CACHE_KEY = 'seed.weather.v3';
const CACHE_TTL_MS = 15 * 60 * 1000;

function isNightLocally(now = new Date()): boolean {
  const hours = now.getHours() + now.getMinutes() / 60;
  return hours >= 18.5 || hours < 6;
}

// WMO weather codes: rain/drizzle/showers/thunder → rain, everything else by day → sun.
function modeFromWeatherCode(code: number, isDay: boolean): WeatherMode {
  if (!isDay) return 'night';
  const rainy =
    (code >= 51 && code <= 67) || // drizzle + rain
    (code >= 80 && code <= 82) || // rain showers
    (code >= 95 && code <= 99); // thunderstorm
  return rainy ? 'rain' : 'sun';
}

function labelFor(mode: WeatherMode): string {
  if (mode === 'rain') return 'Rain';
  if (mode === 'night') return 'Night';
  return 'Sunny';
}

// Dev-only: preview a mode without waiting for real weather, e.g. /dashboard?weather=rain
function devWeatherOverride(): WeatherMode | null {
  if (!import.meta.env.DEV) return null;
  try {
    const value = new URLSearchParams(window.location.search).get('weather');
    return value === 'rain' || value === 'sun' || value === 'night' ? value : null;
  } catch {
    return null;
  }
}

function readCache(): (AutoWeather & { ts: number }) | null {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AutoWeather & { ts?: number };
    if (!parsed?.mode || typeof parsed.ts !== 'number') return null;
    if (Date.now() - parsed.ts > CACHE_TTL_MS) return null;
    return parsed as AutoWeather & { ts: number };
  } catch {
    return null;
  }
}

function writeCache(value: AutoWeather): void {
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ...value, ts: Date.now() }));
  } catch {
    /* storage may be unavailable (private mode) */
  }
}

async function fetchJson(url: string, timeoutMs: number): Promise<Record<string, unknown>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as Record<string, unknown>;
  } finally {
    clearTimeout(timer);
  }
}

// One shared request so mounting the header and the scene at the same time (plus React
// StrictMode in dev) never fires duplicate network calls.
let inflight: Promise<AutoWeather> | null = null;

function toNumber(value: unknown): number | null {
  const parsed = typeof value === 'number' ? value : Number.parseFloat(String(value));
  return Number.isFinite(parsed) ? parsed : null;
}

async function resolveWeather(): Promise<AutoWeather> {
  let coords = FALLBACK_COORDS;
  let place: string | undefined;

  // Keyless, CORS-friendly IP location. Falls back to Colombo on any failure.
  try {
    const geo = await fetchJson('https://get.geojs.io/v1/ip/geo.json', 5000);
    const lat = toNumber(geo.latitude);
    const lon = toNumber(geo.longitude);
    if (lat !== null && lon !== null) {
      coords = { latitude: lat, longitude: lon };
      place = typeof geo.city === 'string' && geo.city ? geo.city : undefined;
    }
  } catch {
    /* use Sri Lanka fallback */
  }

  const localMode: WeatherMode = isNightLocally() ? 'night' : 'sun';
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${coords.latitude}` +
      `&longitude=${coords.longitude}&current=weather_code,is_day&timezone=auto`;
    const data = await fetchJson(url, 6000);
    const current = (data.current ?? {}) as { weather_code?: number; is_day?: number };
    const code = typeof current.weather_code === 'number' ? current.weather_code : 0;
    const isDay = current.is_day !== 0;
    const mode = modeFromWeatherCode(code, isDay);
    const next: AutoWeather = { mode, label: labelFor(mode), place };
    writeCache(next);
    return next;
  } catch {
    const next: AutoWeather = { mode: localMode, label: labelFor(localMode), place };
    writeCache(next);
    return next;
  }
}

// Automatically picks the ambient weather: night by local clock, rain if it is raining at
// the visitor's location, otherwise sun. Location comes from a keyless IP lookup; weather
// from Open-Meteo (no API key). Falls back to local time.
export function useAutoWeather(): AutoWeather {
  const [state, setState] = useState<AutoWeather>(() => {
    const forced = devWeatherOverride();
    if (forced) return { mode: forced, label: labelFor(forced) };
    const cached = readCache();
    if (cached) return { mode: cached.mode, label: cached.label, place: cached.place };
    const mode: WeatherMode = isNightLocally() ? 'night' : 'sun';
    return { mode, label: labelFor(mode) };
  });

  useEffect(() => {
    document.body.setAttribute('data-weather', state.mode);
  }, [state.mode]);

  useEffect(() => {
    const forced = devWeatherOverride();
    if (forced) return; // dev preview via ?weather=..., don't hit the network
    if (readCache()) return; // fresh enough; avoid extra network calls
    let cancelled = false;

    inflight = inflight ?? resolveWeather();
    const request = inflight;
    request
      .then((next) => {
        if (!cancelled) setState(next);
      })
      .catch(() => {
        /* keep the local-time fallback already applied */
      })
      .finally(() => {
        if (inflight === request) inflight = null;
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}

const STARS = [
  { top: 8, left: 6, size: 2, delay: 0 },
  { top: 14, left: 18, size: 3, delay: -0.8 },
  { top: 6, left: 27, size: 2, delay: -1.6 },
  { top: 20, left: 34, size: 2, delay: -2.1 },
  { top: 10, left: 44, size: 3, delay: -0.5 },
  { top: 25, left: 52, size: 2, delay: -1.2 },
  { top: 7, left: 61, size: 2, delay: -2.7 },
  { top: 17, left: 68, size: 3, delay: -0.3 },
  { top: 11, left: 77, size: 2, delay: -1.9 },
  { top: 23, left: 84, size: 2, delay: -0.9 },
  { top: 5, left: 91, size: 3, delay: -2.4 },
  { top: 16, left: 96, size: 2, delay: -1.4 },
  { top: 32, left: 12, size: 2, delay: -2.9 },
  { top: 38, left: 24, size: 2, delay: -0.6 },
  { top: 30, left: 41, size: 3, delay: -1.7 },
  { top: 40, left: 58, size: 2, delay: -2.2 },
  { top: 34, left: 73, size: 2, delay: -1.1 },
  { top: 42, left: 88, size: 3, delay: -0.4 },
];

const RAIN_DROPS = [
  { left: 6, dur: 1.1, delay: -0.2 },
  { left: 14, dur: 0.95, delay: -0.7 },
  { left: 23, dur: 1.25, delay: -0.4 },
  { left: 32, dur: 1.0, delay: -0.9 },
  { left: 41, dur: 1.15, delay: -0.1 },
  { left: 51, dur: 0.9, delay: -0.5 },
  { left: 60, dur: 1.2, delay: -0.8 },
  { left: 69, dur: 1.05, delay: -0.3 },
  { left: 78, dur: 1.18, delay: -0.6 },
  { left: 87, dur: 0.98, delay: -0.15 },
  { left: 94, dur: 1.12, delay: -0.75 },
];

// Full animated weather scene. Rendered once per page, behind the page content.
export function WeatherAmbientLayer() {
  return (
    <div className="weather-ambient-layer" aria-hidden="true">
      {/* animated landscape */}
      <div className="scene-sky" />
      <LandscapeScene />
      <div className="scene-veil" />

      {/* sky tints */}
      <div className="weather-sky-glow weather-sky-glow--rain" />
      <div className="weather-sky-glow weather-sky-glow--sun" />
      <div className="weather-sky-glow weather-sky-glow--night" />

      {/* rain clouds — only when raining */}
      <div className="weather-clouds">
        <span className="rain-cloud rain-cloud--1" />
        <span className="rain-cloud rain-cloud--2" />
        <span className="rain-cloud rain-cloud--3" />
        <span className="rain-cloud rain-cloud--4" />
      </div>

      {/* rain */}
      <div className="weather-rain-container">
        {RAIN_DROPS.map((d, i) => (
          <span
            key={i}
            className="rain-drop"
            style={{ left: `${d.left}%`, animationDuration: `${d.dur}s`, animationDelay: `${d.delay}s` }}
          />
        ))}
      </div>

      {/* sun + occasional birds — only on a clear day */}
      <div className="weather-sun-container">
        <span className="sun-halo" />
        <span className="sun-orb" />
        <div className="weather-birds">
          {[0, 1, 2].map((i) => (
            <span key={i} className={`bird bird--${i + 1}`}>
              <svg viewBox="0 0 40 16" fill="none">
                <path
                  d="M1 10 Q 10 1 20 10 Q 30 1 39 10"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          ))}
        </div>
      </div>

      {/* moon + stars — only at night */}
      <div className="weather-night-container">
        <span className="night-moon" />
        <span className="shooting-star" />
        {STARS.map((s, i) => (
          <span
            key={i}
            className="night-star"
            style={{
              top: `${s.top}%`,
              left: `${s.left}%`,
              width: `${s.size}px`,
              height: `${s.size}px`,
              animationDelay: `${s.delay}s`,
            }}
          />
        ))}
      </div>
    </div>
  );
}
