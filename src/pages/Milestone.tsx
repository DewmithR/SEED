import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../auth/AuthProvider';
import {
  createMilestoneVerification,
  demoDataMode,
  DEMO_UID,
  fetchGrowingSpaces,
  fetchMilestones,
  fetchPlans,
  fetchProfile,
} from '../lib/data';
import {
  formatDate,
  formatDateTime,
  formatDistance,
  haversineMeters,
  SPACE_TYPE_LABELS,
} from '../lib/format';
import { useAsyncData } from '../lib/useAsyncData';
import type { MilestoneStage, OfficerDecision } from '../types';

const STAGES: Array<{ value: MilestoneStage; title: string; body: string; icon: string }> = [
  {
    value: 'prep',
    title: 'Land preparation',
    body: 'Plot cleared, soil prepared, seeds or seedlings ready.',
    icon: 'landscape',
  },
  {
    value: 'vegetative',
    title: 'Vegetative growth',
    body: 'Leaves and stems developing, crop established.',
    icon: 'eco',
  },
  {
    value: 'flowering',
    title: 'Flowering / filling',
    body: 'Flowers, pods or grain forming before harvest.',
    icon: 'local_florist',
  },
];

const DECISION_CLASS: Record<OfficerDecision, string> = {
  pending: 'badge badge-amber',
  approved: 'badge badge-green',
  flagged: 'badge badge-red',
};

const DECISION_LABEL: Record<OfficerDecision, string> = {
  pending: 'Awaiting review',
  approved: 'Approved',
  flagged: 'Flagged',
};

export default function Milestone() {
  const { planId } = useParams<{ planId: string }>();
  const { user } = useAuth();
  const uid = user?.uid ?? (demoDataMode ? DEMO_UID : '');

  const plans = useAsyncData(() => fetchPlans(uid), [uid]);
  const spaces = useAsyncData(() => fetchGrowingSpaces(uid), [uid]);
  const milestones = useAsyncData(() => fetchMilestones(uid), [uid]);
  const profile = useAsyncData(() => fetchProfile(uid), [uid]);

  const [stage, setStage] = useState<MilestoneStage>('vegetative');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number; accuracy: number } | null>(null);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const stageInitialised = useRef(false);

  const plan = (plans.data ?? []).find((item) => item.id === planId);
  const space = (spaces.data ?? []).find((item) => item.id === plan?.space_id);
  const planCheckins = (milestones.data ?? []).filter((item) => item.plan_id === planId);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    stageInitialised.current = false;
    setStage('vegetative');
    setError(null);
    setNotice(null);
  }, [planId]);

  useEffect(() => {
    if (stageInitialised.current || !planCheckins.length) return;
    stageInitialised.current = true;
    const last = planCheckins[0]?.stage;
    if (last) setStage(last);
  }, [planCheckins]);

  function captureLocation() {
    setGeoError(null);
    if (!('geolocation' in navigator)) {
      setGeoError('This browser does not support GPS.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({
          lat: Number(position.coords.latitude.toFixed(6)),
          lng: Number(position.coords.longitude.toFixed(6)),
          accuracy: Math.round(position.coords.accuracy),
        });
        setLocating(false);
      },
      (geo) => {
        setGeoError(
          geo.code === geo.PERMISSION_DENIED
            ? 'Location permission was denied. Allow GPS to complete a check-in.'
            : 'Could not get GPS. Move to an open area and try again.',
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 },
    );
  }

  function resetForm() {
    setFile(null);
    setPreview(null);
    setNotes('');
    setCoords(null);
    setGeoError(null);
    if (inputRef.current) inputRef.current.value = '';
  }

  const distance =
    coords && space?.lat !== undefined && space?.lng !== undefined
      ? haversineMeters(coords, { lat: space.lat, lng: space.lng })
      : undefined;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (!plan) {
      setError('Choose a crop plan first.');
      return;
    }
    if (!file) {
      setError('Take a live photo of the crop for this check-in.');
      return;
    }
    if (!coords) {
      setError('Capture your GPS location so this check-in can be verified.');
      return;
    }
    setSaving(true);
    try {
      await createMilestoneVerification(
        {
          plan_id: plan.id,
          user_id: uid,
          stage,
          captured_lat: coords.lat,
          captured_lng: coords.lng,
          distance_from_plot_m: distance,
          device_meta: {
            userAgent: navigator.userAgent,
            platform: navigator.platform,
            language: navigator.language,
            accuracy_m: coords.accuracy,
          },
          crop_name: plan.crop_id,
          space_name: space?.space_name,
          district: space?.district,
          farmer_name: profile.data?.full_name,
          notes: notes.trim(),
        },
        file,
      );
      resetForm();
      setNotice('Check-in submitted. An officer can now review it.');
      milestones.reload();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Could not submit this check-in.');
    } finally {
      setSaving(false);
    }
  }

  if (!plans.loading && !plan) {
    return (
      <AppShell
        eyebrow="Milestone check-in"
        title="Choose a crop plan"
        subtitle="Milestone check-ins are linked to an active crop plan."
        actions={
          <Link to="/dashboard" className="btn-secondary">
            Back to dashboard
          </Link>
        }
      >
        <section className="surface-card p-5 max-w-2xl">
          {(plans.data ?? []).length === 0 ? (
            <div className="text-center py-6">
              <p className="font-headline text-title-md text-ink mb-1">No crop plans yet</p>
              <p className="text-body-md text-ink-muted mb-4">
                Add a growing space and a crop plan from the dashboard first.
              </p>
              <Link to="/onboarding/plot" className="btn-primary">
                Add growing space
              </Link>
            </div>
          ) : (
            <ul className="flex flex-col divide-y divide-outline-subtle">
              {(plans.data ?? []).map((item) => {
                const rowSpace = (spaces.data ?? []).find((candidate) => candidate.id === item.space_id);
                return (
                  <li key={item.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-ink truncate">{item.crop_id}</p>
                      <p className="text-label-md text-ink-muted truncate">
                        {rowSpace?.space_name ?? 'Space removed'} · planted {formatDate(item.start_date)}
                      </p>
                    </div>
                    <Link to={`/milestone/${item.id}`} className="btn-secondary px-3 py-1.5">
                      Check in
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </AppShell>
    );
  }

  return (
    <AppShell
      eyebrow="Milestone check-in"
      title={plan ? plan.crop_id : 'Milestone check-in'}
      subtitle={
        plan
          ? `${space?.space_name ?? 'Growing space'}${space ? ` · ${SPACE_TYPE_LABELS[space.space_type]}` : ''} · planted ${formatDate(plan.start_date)}`
          : 'Capture a photo and GPS to verify crop progress.'
      }
      actions={
        <Link to="/dashboard" className="btn-secondary">
          Back to dashboard
        </Link>
      }
    >
      <div className="grid lg:grid-cols-5 gap-6 items-start">
        <form className="lg:col-span-3 surface-card p-5 md:p-6" onSubmit={onSubmit}>
          {error && (
            <p className="mb-4 rounded-xl bg-red-alert-tint text-on-red-alert-tint px-3 py-2 text-body-md">
              {error}
            </p>
          )}
          {notice && (
            <p className="mb-4 rounded-xl bg-leaf-tint text-on-leaf-tint px-3 py-2 text-body-md">
              {notice}
            </p>
          )}

          <div className="form-field mb-5">
            <span className="form-label">Growth stage</span>
            <div className="mt-1.5 grid sm:grid-cols-3 gap-2">
              {STAGES.map((item) => {
                const active = stage === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setStage(item.value)}
                    className={`text-left rounded-xl border p-3 transition-colors ${
                      active
                        ? 'border-leaf-dark bg-leaf-tint'
                        : 'border-outline-subtle bg-surface-soft hover:border-leaf/40'
                    }`}
                  >
                    <span className={`material-symbols-outlined text-[20px] ${active ? 'text-on-leaf-tint' : 'text-leaf'}`} aria-hidden="true">
                      {item.icon}
                    </span>
                    <span className="block text-label-md font-semibold text-ink mt-1">{item.title}</span>
                    <span className="block text-label-md text-ink-muted mt-0.5 leading-snug">{item.body}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="form-field mb-4">
            <span className="form-label">Live photo</span>
            <label className="mt-1 block rounded-2xl border-2 border-dashed border-outline-subtle bg-surface-soft hover:border-leaf/50 transition-colors cursor-pointer overflow-hidden">
              <input
                ref={inputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="sr-only"
                onChange={(event) => {
                  setFile(event.target.files?.[0] ?? null);
                  setPreview(null);
                }}
              />
              {preview ? (
                <span className="block relative">
                  <img src={preview} alt="Milestone check-in" className="w-full max-h-72 object-cover" />
                  <span className="absolute bottom-2 right-2 rounded-full bg-ink/75 text-on-ink px-3 py-1 text-label-md">
                    Retake photo
                  </span>
                </span>
              ) : (
                <span className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-center">
                  <span className="w-12 h-12 rounded-full bg-leaf-tint text-on-leaf-tint grid place-items-center">
                    <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                      photo_camera
                    </span>
                  </span>
                  <span className="text-label-md font-semibold text-ink">Take a photo of the crop</span>
                  <span className="text-label-md text-ink-muted">Use the rear camera on a phone for a clear view</span>
                </span>
              )}
            </label>
          </div>

          <div className="rounded-2xl border border-outline-subtle bg-surface-soft p-4 mb-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="form-label">GPS location</p>
                <p className="text-body-md text-ink-muted">
                  Required for the check-in. The distance to your plot is checked again by the server.
                </p>
              </div>
              <button type="button" className="btn-secondary px-3 py-1.5 shrink-0" onClick={captureLocation} disabled={locating}>
                {locating ? 'Locating…' : coords ? 'Refresh GPS' : 'Use my GPS'}
              </button>
            </div>
            {coords && (
              <div className="mt-3 grid grid-cols-2 gap-2 text-label-md">
                <div className="rounded-xl bg-surface-lowest border border-outline-subtle px-3 py-2">
                  <p className="text-ink-muted">Accuracy</p>
                  <p className="text-ink font-semibold">±{coords.accuracy} m</p>
                </div>
                <div className="rounded-xl bg-surface-lowest border border-outline-subtle px-3 py-2">
                  <p className="text-ink-muted">Distance to plot</p>
                  <p className="text-ink font-semibold">{formatDistance(distance)}</p>
                </div>
              </div>
            )}
            {geoError && <p className="mt-2 text-label-md text-red-alert">{geoError}</p>}
            {!coords && !geoError && (
              <p className="mt-2 text-label-md text-ink-muted font-mono">
                {space?.lat !== undefined && space?.lng !== undefined
                  ? `Plot: ${space.lat.toFixed(5)}, ${space.lng.toFixed(5)}`
                  : 'This plot has no saved GPS. Add it in plot settings.'}
              </p>
            )}
          </div>

          <label className="form-field mb-5">
            <span className="form-label">Notes for the officer (optional)</span>
            <textarea
              className="app-textarea"
              rows={3}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Anything the officer should know about this stage?"
            />
          </label>

          <button type="submit" className="btn-primary w-full" disabled={saving}>
            {saving ? 'Submitting check-in…' : 'Submit check-in'}
          </button>
          <p className="mt-2 text-label-md text-ink-muted text-center">
            Photos and GPS are stored with this record. Officer decisions are enforced by security rules.
          </p>
        </form>

        <section className="lg:col-span-2 surface-card p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-headline text-headline-md text-ink">Check-in history</h2>
              <p className="text-body-md text-ink-muted">For this crop plan.</p>
            </div>
            <span className="badge badge-neutral">{planCheckins.length}</span>
          </div>

          {milestones.loading ? (
            <p className="text-body-md text-ink-muted">Loading…</p>
          ) : planCheckins.length === 0 ? (
            <p className="text-body-md text-ink-muted rounded-xl border border-dashed border-outline-subtle p-4">
              No check-ins yet. Submit the first one on the left.
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {planCheckins.map((item) => {
                const decision = item.officer_decision ?? 'pending';
                return (
                  <li key={item.id} className="rounded-2xl border border-outline-subtle bg-surface-soft overflow-hidden">
                    {item.photo_url && (
                      <img src={item.photo_url} alt="Check-in" className="w-full h-32 object-cover" />
                    )}
                    <div className="p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-label-md font-semibold text-ink capitalize">{item.stage}</p>
                        <span className={DECISION_CLASS[decision]}>{DECISION_LABEL[decision]}</span>
                      </div>
                      <p className="text-label-md text-ink-muted mt-1">
                        {formatDateTime(item.captured_at)} · {formatDistance(item.distance_from_plot_m)} from plot
                      </p>
                      {item.officer_notes && (
                        <p className="text-label-md text-ink-muted mt-1.5 border-t border-outline-subtle pt-1.5">
                          Officer: {item.officer_notes}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </AppShell>
  );
}
