import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../auth/AuthProvider';
import {
  createHealthInvestigation,
  demoDataMode,
  DEMO_UID,
  fetchHealthInvestigations,
  fetchPlans,
} from '../lib/data';
import { formatDateTime } from '../lib/format';
import { useAsyncData } from '../lib/useAsyncData';

const SYMPTOMS = [
  'Yellowing leaves',
  'Brown spots',
  'Wilting',
  'Holes in leaves',
  'White powder',
  'Stunted growth',
  'Pest visible',
  'Root damage',
  'Other',
];

export default function PlantHealth() {
  const { user } = useAuth();
  const uid = user?.uid ?? (demoDataMode ? DEMO_UID : '');

  const plans = useAsyncData(() => fetchPlans(uid), [uid]);
  const health = useAsyncData(() => fetchHealthInvestigations(uid), [uid]);

  const [planId, setPlanId] = useState('');
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [escalate, setEscalate] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function toggleSymptom(symptom: string) {
    setSymptoms((current) =>
      current.includes(symptom) ? current.filter((item) => item !== symptom) : [...current, symptom],
    );
  }

  function resetForm() {
    setPlanId('');
    setSymptoms([]);
    setNotes('');
    setEscalate(false);
    setFile(null);
    setPreview(null);
    if (inputRef.current) inputRef.current.value = '';
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (!file) {
      setError('Take or choose a clear photo of the affected plant.');
      return;
    }
    if (symptoms.length === 0 && !notes.trim()) {
      setError('Tick at least one symptom or add a short note.');
      return;
    }
    setSaving(true);
    try {
      await createHealthInvestigation(
        {
          user_id: uid,
          plan_id: planId || undefined,
          symptoms_detected: symptoms,
          possible_causes_json: [],
          safe_actions: [],
          escalated_to_officer: escalate,
          notes: notes.trim(),
          lang: 'en',
        },
        file,
      );
      resetForm();
      setNotice('Health report saved. You can find it below.');
      health.reload();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Could not save this report.');
    } finally {
      setSaving(false);
    }
  }

  const planRows = plans.data ?? [];
  const history = health.data ?? [];

  return (
    <AppShell
      eyebrow="Plant health"
      title="Check a sick plant"
      subtitle="Capture the affected plant, note what you see, and keep a record for officer review."
      actions={
        <Link to="/dashboard" className="btn-secondary">
          Back to dashboard
        </Link>
      }
    >
      <div className="grid lg:grid-cols-5 gap-6 items-start">
        <form className="lg:col-span-3 surface-card p-5 md:p-6" onSubmit={onSubmit}>
          <h2 className="font-headline text-headline-md text-ink mb-1">New health report</h2>
          <p className="text-body-md text-ink-muted mb-5">
            AI diagnosis is handled by the backend and is not enabled here. Your photo and notes are stored safely.
          </p>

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

          <label className="form-field mb-4">
            <span className="form-label">Crop plan (optional)</span>
            <select className="app-select" value={planId} onChange={(event) => setPlanId(event.target.value)}>
              <option value="">Not linked to a plan</option>
              {planRows.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.crop_id}
                </option>
              ))}
            </select>
          </label>

          <div className="form-field mb-4">
            <span className="form-label">Photo</span>
            <label className="mt-1 block rounded-2xl border-2 border-dashed border-outline-subtle bg-surface-soft hover:border-leaf/50 transition-colors cursor-pointer overflow-hidden">
              <input
                ref={inputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="sr-only"
                onChange={(event) => {
                  const picked = event.target.files?.[0] ?? null;
                  setFile(picked);
                  setPreview(null);
                }}
              />
              {preview ? (
                <span className="block relative">
                  <img src={preview} alt="Selected plant" className="w-full max-h-72 object-cover" />
                  <span className="absolute bottom-2 right-2 rounded-full bg-ink/75 text-on-ink px-3 py-1 text-label-md">
                    Change photo
                  </span>
                </span>
              ) : (
                <span className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-center">
                  <span className="w-12 h-12 rounded-full bg-leaf-tint text-on-leaf-tint grid place-items-center">
                    <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                      photo_camera
                    </span>
                  </span>
                  <span className="text-label-md font-semibold text-ink">Take or upload a photo</span>
                  <span className="text-label-md text-ink-muted">Close-up of the affected leaves or stem</span>
                </span>
              )}
            </label>
          </div>

          <div className="form-field mb-4">
            <span className="form-label">What do you see?</span>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {SYMPTOMS.map((symptom) => {
                const active = symptoms.includes(symptom);
                return (
                  <button
                    key={symptom}
                    type="button"
                    onClick={() => toggleSymptom(symptom)}
                    className={`px-3 py-1.5 rounded-full text-label-md border transition-colors ${
                      active
                        ? 'bg-leaf-dark text-on-ink border-leaf-dark'
                        : 'bg-surface-soft text-ink-muted border-outline-subtle hover:text-ink'
                    }`}
                  >
                    {symptom}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="form-field mb-4">
            <span className="form-label">Notes</span>
            <textarea
              className="app-textarea"
              rows={3}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="When did it start? Which part of the plant? Any recent rain, fertiliser or pesticide?"
            />
          </label>

          <label className="flex items-start gap-2.5 rounded-xl border border-outline-subtle bg-surface-soft p-3 mb-5 cursor-pointer">
            <input
              type="checkbox"
              className="mt-0.5 rounded border-outline-subtle text-leaf focus:ring-leaf"
              checked={escalate}
              onChange={(event) => setEscalate(event.target.checked)}
            />
            <span>
              <span className="block text-label-md font-semibold text-ink">Ask an officer to review</span>
              <span className="block text-label-md text-ink-muted">
                Mark this report for follow-up by your agriculture officer.
              </span>
            </span>
          </label>

          <button type="submit" className="btn-primary w-full" disabled={saving}>
            {saving ? 'Saving report…' : 'Save health report'}
          </button>
        </form>

        <section className="lg:col-span-2 surface-card p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-headline text-headline-md text-ink">Your reports</h2>
              <p className="text-body-md text-ink-muted">Saved on this account.</p>
            </div>
            <span className="badge badge-neutral">{history.length}</span>
          </div>

          {health.loading ? (
            <p className="text-body-md text-ink-muted">Loading…</p>
          ) : history.length === 0 ? (
            <p className="text-body-md text-ink-muted rounded-xl border border-dashed border-outline-subtle p-4">
              No health reports yet. Add your first one on the left.
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {history.map((item) => {
                const plan = planRows.find((row) => row.id === item.plan_id);
                return (
                  <li key={item.id} className="rounded-2xl border border-outline-subtle bg-surface-soft overflow-hidden">
                    <div className="flex gap-3 p-3">
                      {item.photo_url ? (
                        <img
                          src={item.photo_url}
                          alt="Plant health report"
                          className="w-16 h-16 rounded-xl object-cover shrink-0 bg-surface-muted"
                        />
                      ) : (
                        <span className="w-16 h-16 rounded-xl bg-leaf-tint text-on-leaf-tint grid place-items-center shrink-0">
                          <span className="material-symbols-outlined" aria-hidden="true">
                            eco
                          </span>
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {item.symptoms_detected.slice(0, 2).map((symptom) => (
                            <span key={symptom} className="badge badge-neutral">
                              {symptom}
                            </span>
                          ))}
                          {item.escalated_to_officer && <span className="badge badge-amber">Officer</span>}
                        </div>
                        <p className="text-label-md text-ink-muted mt-1 truncate">
                          {plan ? plan.crop_id : 'General report'} · {formatDateTime(item.created_at)}
                        </p>
                      </div>
                    </div>
                    {item.notes && (
                      <p className="px-3 pb-3 text-label-md text-ink-muted line-clamp-2">{item.notes}</p>
                    )}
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
