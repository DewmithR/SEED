import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { GeoPoint, Timestamp } from 'firebase/firestore';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../auth/AuthProvider';
import {
  createGrowingSpace,
  createPlan,
  demoDataMode,
  DEMO_UID,
  fetchGrowingSpaces,
  fetchProfile,
  updateGrowingSpace,
} from '../lib/data';
import { AREA_UNITS, SPACE_TYPE_LABELS, formatArea, formatLkr } from '../lib/format';
import { useAsyncData } from '../lib/useAsyncData';
import { toPerches } from '../lib/validation';
import type { AreaUnit, GrowingPurpose, SpaceType } from '../types';

type ExperienceLevel = 'beginner' | 'intermediate' | 'pro';

interface FormState {
  space_name: string;
  area_value: string;
  area_unit: AreaUnit;
  space_type: SpaceType;
  sunlight_hours: string;
  soil_type: string;
  drainage: string;
  water_source: string;
  budget_lkr: string;
  purpose: GrowingPurpose;
  experience_level: ExperienceLevel;
  weekly_hours: string;
  district: string;
  ds_division: string;
  gn_division: string;
  lat?: number;
  lng?: number;
  crop_id: string;
  crop_start: string;
  crop_harvest: string;
}

const DEFAULT_FORM: FormState = {
  space_name: '',
  area_value: '',
  area_unit: 'perches',
  space_type: 'open_ground',
  sunlight_hours: '6',
  soil_type: 'Loam',
  drainage: 'Well drained',
  water_source: 'Well',
  budget_lkr: '',
  purpose: 'household_consumption',
  experience_level: 'beginner',
  weekly_hours: '8',
  district: '',
  ds_division: '',
  gn_division: '',
  crop_id: '',
  crop_start: new Date().toISOString().slice(0, 10),
  crop_harvest: (() => {
    const date = new Date();
    date.setDate(date.getDate() + 90);
    return date.toISOString().slice(0, 10);
  })(),
};

const STEPS = ['Land', 'Water & soil', 'Goals & budget'];

function toTimestamp(iso: string): Timestamp | undefined {
  if (!iso) return undefined;
  const date = new Date(`${iso}T00:00:00`);
  return Number.isNaN(date.getTime()) ? undefined : Timestamp.fromDate(date);
}

export default function PlotSetup() {
  const { user } = useAuth();
  const uid = user?.uid ?? (demoDataMode ? DEMO_UID : '');
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get('edit');
  const isEdit = Boolean(editId);

  const spaces = useAsyncData(() => fetchGrowingSpaces(uid), [uid]);
  const profile = useAsyncData(() => fetchProfile(uid), [uid]);

  const [step, setStep] = useState(0);
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [geoNotice, setGeoNotice] = useState<string | null>(null);
  const loadedEdit = useRef<string | null>(null);
  const prefilledProfile = useRef(false);

  useEffect(() => {
    if (!profile.data || prefilledProfile.current) return;
    prefilledProfile.current = true;
    setForm((current) => ({
      ...current,
      district: current.district || profile.data?.district || '',
      ds_division: current.ds_division || profile.data?.ds_division || '',
      gn_division: current.gn_division || profile.data?.gn_division || '',
    }));
  }, [profile.data]);

  useEffect(() => {
    if (!editId || loadedEdit.current === editId) return;
    const space = spaces.data?.find((item) => item.id === editId);
    if (!space) return;
    loadedEdit.current = editId;
    setForm({
      space_name: space.space_name,
      area_value: String(space.area_value),
      area_unit: space.area_unit,
      space_type: space.space_type,
      sunlight_hours: String(space.sunlight_hours),
      soil_type: space.soil_type ?? 'Loam',
      drainage: space.drainage ?? 'Well drained',
      water_source: space.water_source ?? 'Well',
      budget_lkr: String(space.budget_lkr ?? ''),
      purpose: space.purpose ?? 'household_consumption',
      experience_level: space.experience_level ?? 'beginner',
      weekly_hours: String(space.weekly_hours ?? '8'),
      district: space.district ?? '',
      ds_division: space.ds_division ?? '',
      gn_division: space.gn_division ?? '',
      lat: space.lat,
      lng: space.lng,
      crop_id: '',
      crop_start: DEFAULT_FORM.crop_start,
      crop_harvest: DEFAULT_FORM.crop_harvest,
    });
  }, [editId, spaces.data]);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function useMyLocation() {
    setGeoNotice(null);
    if (!('geolocation' in navigator)) {
      setGeoNotice('This browser does not support location access.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setForm((current) => ({
          ...current,
          lat: Number(position.coords.latitude.toFixed(6)),
          lng: Number(position.coords.longitude.toFixed(6)),
        }));
        setGeoNotice(`Location captured (±${Math.round(position.coords.accuracy)} m).`);
        setLocating(false);
      },
      (geoError) => {
        setGeoNotice(
          geoError.code === geoError.PERMISSION_DENIED
            ? 'Location permission was denied. You can enter your district manually.'
            : 'Could not get your location. Check GPS and try again.',
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 },
    );
  }

  function validateStep(target: number): string | null {
    if (target >= 0) {
      if (!form.space_name.trim()) return 'Give this growing space a name.';
      const area = Number(form.area_value);
      if (!Number.isFinite(area) || area <= 0) return 'Enter an area greater than zero.';
      if (!SPACE_TYPE_LABELS[form.space_type]) return 'Choose a space type.';
      const sun = Number(form.sunlight_hours);
      if (!Number.isFinite(sun) || sun < 0 || sun > 14) return 'Sunlight hours must be between 0 and 14.';
    }
    if (target >= 1) {
      if (!form.soil_type.trim()) return 'Choose or enter the soil type.';
      if (!form.drainage.trim()) return 'Choose the drainage condition.';
      if (!form.water_source.trim()) return 'Choose the main water source.';
      if (!form.district.trim()) return 'Enter your district.';
    }
    if (target >= 2) {
      const budget = Number(form.budget_lkr);
      if (!Number.isFinite(budget) || budget < 0) return 'Enter a budget in LKR (0 or more).';
      const hours = Number(form.weekly_hours);
      if (!Number.isFinite(hours) || hours < 0 || hours > 168) return 'Weekly hours must be between 0 and 168.';
    }
    return null;
  }

  function nextStep() {
    const message = validateStep(step);
    if (message) {
      setError(message);
      return;
    }
    setError(null);
    setStep((current) => Math.min(2, current + 1));
  }

  async function onSave(event?: FormEvent) {
    event?.preventDefault();
    const message = validateStep(2);
    if (message) {
      setError(message);
      return;
    }
    if (!uid) {
      setError('Sign in again to save this growing space.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const areaValue = Number(form.area_value);
      const base = {
        space_name: form.space_name.trim(),
        area_value: areaValue,
        area_unit: form.area_unit,
        area_perches: Math.round(toPerches(areaValue, form.area_unit) * 100) / 100,
        space_type: form.space_type,
        sunlight_hours: Number(form.sunlight_hours),
        soil_type: form.soil_type.trim(),
        drainage: form.drainage.trim(),
        water_source: form.water_source.trim(),
        budget_lkr: Number(form.budget_lkr),
        purpose: form.purpose,
        experience_level: form.experience_level,
        weekly_hours: Number(form.weekly_hours),
        lat: form.lat,
        lng: form.lng,
        geo: form.lat !== undefined && form.lng !== undefined ? new GeoPoint(form.lat, form.lng) : undefined,
        district: form.district.trim(),
        ds_division: form.ds_division.trim(),
        gn_division: form.gn_division.trim(),
      };

      if (isEdit && editId) {
        await updateGrowingSpace(editId, base);
      } else {
        const spaceId = await createGrowingSpace({ ...base, user_id: uid });
        if (form.crop_id.trim()) {
          await createPlan({
            user_id: uid,
            space_id: spaceId,
            crop_id: form.crop_id.trim(),
            status: 'active',
            start_date: toTimestamp(form.crop_start),
            expected_harvest_date: toTimestamp(form.crop_harvest),
            total_cost_lkr: Number(form.budget_lkr) || undefined,
            verification_status: 'unverified',
          });
        }
      }
      navigate('/dashboard', { replace: true });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save this growing space.');
    } finally {
      setSaving(false);
    }
  }

  const areaPerches =
    Number(form.area_value) > 0 ? toPerches(Number(form.area_value), form.area_unit) : 0;

  return (
    <AppShell
      eyebrow={isEdit ? 'Edit plot' : 'Plot setup'}
      title={isEdit ? 'Edit growing space' : 'Add a growing space'}
      subtitle="Record the land, water and budget facts once. Everything else builds on this."
      actions={
        <Link to="/dashboard" className="btn-secondary">
          Back to dashboard
        </Link>
      }
    >
      <div className="grid lg:grid-cols-3 gap-6 items-start">
        <form className="lg:col-span-2 surface-card p-5 md:p-6" onSubmit={onSave}>
          <ol className="flex items-center gap-2 mb-6" aria-label="Setup steps">
            {STEPS.map((label, index) => (
              <li key={label} className="flex-1 flex items-center gap-2">
                <span
                  className={`w-7 h-7 rounded-full grid place-items-center text-label-md font-semibold shrink-0 ${
                    index <= step ? 'bg-ink text-on-ink' : 'bg-surface-muted text-ink-muted'
                  }`}
                >
                  {index + 1}
                </span>
                <span
                  className={`text-label-md truncate ${index === step ? 'text-ink font-semibold' : 'text-ink-muted'}`}
                >
                  {label}
                </span>
                {index < STEPS.length - 1 && (
                  <span className={`hidden sm:block h-px flex-1 ${index < step ? 'bg-ink' : 'bg-outline-subtle'}`} />
                )}
              </li>
            ))}
          </ol>

          {error && (
            <p className="mb-4 rounded-xl bg-red-alert-tint text-on-red-alert-tint px-3 py-2 text-body-md">
              {error}
            </p>
          )}

          {step === 0 && (
            <div className="flex flex-col gap-4">
              <label className="form-field">
                <span className="form-label">Name this space</span>
                <input
                  className="app-input"
                  value={form.space_name}
                  onChange={(event) => update('space_name', event.target.value)}
                  placeholder="e.g. Home paddy plot, Backyard beds"
                  autoFocus
                />
              </label>

              <div className="grid sm:grid-cols-2 gap-3">
                <label className="form-field">
                  <span className="form-label">Area</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="app-input"
                    value={form.area_value}
                    onChange={(event) => update('area_value', event.target.value)}
                    placeholder="e.g. 40"
                  />
                </label>
                <label className="form-field">
                  <span className="form-label">Unit</span>
                  <select
                    className="app-select"
                    value={form.area_unit}
                    onChange={(event) => update('area_unit', event.target.value as AreaUnit)}
                  >
                    {AREA_UNITS.map((unit) => (
                      <option key={unit.value} value={unit.value}>
                        {unit.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {areaPerches > 0 && (
                <p className="-mt-1 text-label-md text-ink-muted">
                  Normalised: {formatArea(Math.round(areaPerches * 100) / 100, 'perches')}
                </p>
              )}

              <div className="grid sm:grid-cols-2 gap-3">
                <label className="form-field">
                  <span className="form-label">Space type</span>
                  <select
                    className="app-select"
                    value={form.space_type}
                    onChange={(event) => update('space_type', event.target.value as SpaceType)}
                  >
                    {(Object.keys(SPACE_TYPE_LABELS) as SpaceType[]).map((type) => (
                      <option key={type} value={type}>
                        {SPACE_TYPE_LABELS[type]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="form-field">
                  <span className="form-label">Sunlight hours / day</span>
                  <input
                    type="number"
                    min="0"
                    max="14"
                    step="0.5"
                    className="app-input"
                    value={form.sunlight_hours}
                    onChange={(event) => update('sunlight_hours', event.target.value)}
                  />
                </label>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="flex flex-col gap-4">
              <div className="grid sm:grid-cols-2 gap-3">
                <label className="form-field">
                  <span className="form-label">Soil type</span>
                  <select
                    className="app-select"
                    value={form.soil_type}
                    onChange={(event) => update('soil_type', event.target.value)}
                  >
                    {['Clay', 'Clay loam', 'Loam', 'Sandy loam', 'Sandy', 'Other'].map((soil) => (
                      <option key={soil} value={soil}>
                        {soil}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="form-field">
                  <span className="form-label">Drainage</span>
                  <select
                    className="app-select"
                    value={form.drainage}
                    onChange={(event) => update('drainage', event.target.value)}
                  >
                    {['Well drained', 'Moderate', 'Poor', 'Waterlogged'].map((drainage) => (
                      <option key={drainage} value={drainage}>
                        {drainage}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="form-field">
                <span className="form-label">Main water source</span>
                <select
                  className="app-select"
                  value={form.water_source}
                  onChange={(event) => update('water_source', event.target.value)}
                >
                  {['Well', 'Canal', 'Tank', 'Tap', 'Rain-fed', 'Other'].map((source) => (
                    <option key={source} value={source}>
                      {source}
                    </option>
                  ))}
                </select>
              </label>

              <div className="rounded-2xl border border-outline-subtle bg-surface-soft p-4 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="form-label">Plot location</p>
                    <p className="text-body-md text-ink-muted">
                      Used for distance checks during milestone verification.
                    </p>
                  </div>
                  <button type="button" className="btn-secondary px-3 py-1.5" onClick={useMyLocation} disabled={locating}>
                    {locating ? 'Locating…' : 'Use my location'}
                  </button>
                </div>
                {form.lat !== undefined && form.lng !== undefined ? (
                  <p className="text-label-md text-ink-muted font-mono">
                    {form.lat.toFixed(6)}, {form.lng.toFixed(6)}
                    {' · '}
                    <a
                      className="text-leaf hover:underline"
                      href={`https://www.google.com/maps?q=${form.lat},${form.lng}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open map
                    </a>
                  </p>
                ) : (
                  <p className="text-label-md text-ink-muted">No GPS saved yet.</p>
                )}
                {geoNotice && <p className="text-label-md text-ink-muted">{geoNotice}</p>}
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <label className="form-field">
                  <span className="form-label">District</span>
                  <input
                    className="app-input"
                    value={form.district}
                    onChange={(event) => update('district', event.target.value)}
                    placeholder="e.g. Kalutara"
                  />
                </label>
                <label className="form-field">
                  <span className="form-label">DS division</span>
                  <input
                    className="app-input"
                    value={form.ds_division}
                    onChange={(event) => update('ds_division', event.target.value)}
                    placeholder="e.g. Horana"
                  />
                </label>
                <label className="form-field">
                  <span className="form-label">GN division</span>
                  <input
                    className="app-input"
                    value={form.gn_division}
                    onChange={(event) => update('gn_division', event.target.value)}
                    placeholder="e.g. Horana East"
                  />
                </label>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="flex flex-col gap-4">
              <div className="grid sm:grid-cols-2 gap-3">
                <label className="form-field">
                  <span className="form-label">Season budget (LKR)</span>
                  <input
                    type="number"
                    min="0"
                    step="100"
                    className="app-input"
                    value={form.budget_lkr}
                    onChange={(event) => update('budget_lkr', event.target.value)}
                    placeholder="e.g. 45000"
                  />
                </label>
                <label className="form-field">
                  <span className="form-label">Main purpose</span>
                  <select
                    className="app-select"
                    value={form.purpose}
                    onChange={(event) => update('purpose', event.target.value as GrowingPurpose)}
                  >
                    <option value="household_consumption">Household consumption</option>
                    <option value="commercial_sale">Commercial sale</option>
                  </select>
                </label>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <label className="form-field">
                  <span className="form-label">Experience</span>
                  <select
                    className="app-select"
                    value={form.experience_level}
                    onChange={(event) => update('experience_level', event.target.value as ExperienceLevel)}
                  >
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="pro">Experienced</option>
                  </select>
                </label>
                <label className="form-field">
                  <span className="form-label">Time available / week (hours)</span>
                  <input
                    type="number"
                    min="0"
                    max="168"
                    step="1"
                    className="app-input"
                    value={form.weekly_hours}
                    onChange={(event) => update('weekly_hours', event.target.value)}
                  />
                </label>
              </div>

              <div className="rounded-2xl border border-outline-subtle bg-surface-soft p-4">
                <p className="form-label mb-2">Summary</p>
                <dl className="grid grid-cols-2 gap-y-1.5 text-body-md">
                  <dt className="text-ink-muted">Area</dt>
                  <dd className="text-ink font-semibold text-right">{formatArea(areaPerches || 0, 'perches')}</dd>
                  <dt className="text-ink-muted">Budget</dt>
                  <dd className="text-ink font-semibold text-right">{formatLkr(Number(form.budget_lkr) || 0)}</dd>
                  <dt className="text-ink-muted">Sunlight</dt>
                  <dd className="text-ink font-semibold text-right">{form.sunlight_hours} h/day</dd>
                  <dt className="text-ink-muted">Location</dt>
                  <dd className="text-ink font-semibold text-right truncate">
                    {[form.gn_division, form.district].filter(Boolean).join(', ') || 'Not set'}
                  </dd>
                </dl>
              </div>

              {!isEdit && (
                <div className="rounded-2xl border border-dashed border-outline-subtle p-4 flex flex-col gap-3">
                  <div>
                    <p className="form-label">First crop plan (optional)</p>
                    <p className="text-body-md text-ink-muted">
                      Add what you are planting now. You can add more crops later.
                    </p>
                  </div>
                  <label className="form-field">
                    <span className="form-label">Crop</span>
                    <input
                      className="app-input"
                      value={form.crop_id}
                      onChange={(event) => update('crop_id', event.target.value)}
                      placeholder="e.g. Nadu rice (BG 300)"
                    />
                  </label>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <label className="form-field">
                      <span className="form-label">Planting date</span>
                      <input
                        type="date"
                        className="app-input"
                        value={form.crop_start}
                        onChange={(event) => update('crop_start', event.target.value)}
                      />
                    </label>
                    <label className="form-field">
                      <span className="form-label">Expected harvest</span>
                      <input
                        type="date"
                        className="app-input"
                        value={form.crop_harvest}
                        onChange={(event) => update('crop_harvest', event.target.value)}
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 mt-6 pt-4 border-t border-outline-subtle">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setError(null);
                setStep((current) => Math.max(0, current - 1));
              }}
              disabled={step === 0}
            >
              Back
            </button>
            <div className="flex items-center gap-2">
              {step < 2 ? (
                <button type="button" className="btn-primary" onClick={nextStep}>
                  Continue
                </button>
              ) : (
                <button
                  type="button"
                  className="btn-primary"
                  disabled={saving}
                  onClick={() => void onSave()}
                >
                  {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create growing space'}
                </button>
              )}
            </div>
          </div>
        </form>

        <aside className="surface-card p-5">
          <h2 className="font-headline text-headline-md text-ink mb-1">Your spaces</h2>
          <p className="text-body-md text-ink-muted mb-4">Jump into an existing plot record.</p>
          {spaces.loading ? (
            <p className="text-body-md text-ink-muted">Loading…</p>
          ) : (spaces.data ?? []).length === 0 ? (
            <p className="text-body-md text-ink-muted">No spaces saved yet.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {(spaces.data ?? []).map((space) => (
                <li key={space.id}>
                  <Link
                    to={`/onboarding/plot?edit=${space.id}`}
                    className={`block rounded-xl border p-3 transition-colors ${
                      editId === space.id
                        ? 'border-leaf bg-leaf-tint'
                        : 'border-outline-subtle bg-surface-soft hover:border-leaf/40'
                    }`}
                  >
                    <span className="block text-label-md font-semibold text-ink truncate">{space.space_name}</span>
                    <span className="block text-label-md text-ink-muted">
                      {formatArea(space.area_value, space.area_unit)} · {SPACE_TYPE_LABELS[space.space_type]}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 pt-4 border-t border-outline-subtle">
            <Link to="/dashboard" className="text-label-md text-leaf hover:underline">
              View dashboard
            </Link>
          </div>
        </aside>
      </div>
    </AppShell>
  );
}
