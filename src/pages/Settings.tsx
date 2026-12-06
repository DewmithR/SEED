import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../auth/AuthProvider';
import { auth, firebaseConfigured } from '../firebase';
import {
  demoDataMode,
  DEMO_UID,
  fetchGrowingSpaces,
  fetchHealthInvestigations,
  fetchMilestones,
  fetchPlans,
  fetchProfile,
  resetDemoData,
  saveProfile,
} from '../lib/data';
import { AREA_UNITS, downloadJson, formatDate, initials } from '../lib/format';
import { useAsyncData } from '../lib/useAsyncData';
import type { AreaUnit, UserPreferences } from '../types';

interface ProfileForm {
  full_name: string;
  phone: string;
  district: string;
  ds_division: string;
  gn_division: string;
  aga_office: string;
}

const EMPTY_FORM: ProfileForm = {
  full_name: '',
  phone: '',
  district: '',
  ds_division: '',
  gn_division: '',
  aga_office: '',
};

export default function Settings() {
  const { user, role } = useAuth();
  const uid = user?.uid ?? (demoDataMode ? DEMO_UID : '');
  const navigate = useNavigate();

  const profile = useAsyncData(() => fetchProfile(uid), [uid]);
  const [form, setForm] = useState<ProfileForm>(EMPTY_FORM);
  const [prefs, setPrefs] = useState<Required<Pick<UserPreferences, 'area_unit' | 'notifications'>>>({
    area_unit: 'perches',
    notifications: true,
  });
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    if (!profile.data || loaded.current) return;
    loaded.current = true;
    setForm({
      full_name: profile.data.full_name ?? '',
      phone: profile.data.phone ?? '',
      district: profile.data.district ?? '',
      ds_division: profile.data.ds_division ?? '',
      gn_division: profile.data.gn_division ?? '',
      aga_office: profile.data.aga_office ?? '',
    });
    setPrefs({
      area_unit: profile.data.preferences?.area_unit ?? 'perches',
      notifications: profile.data.preferences?.notifications ?? true,
    });
  }, [profile.data]);

  function resetFields() {
    const current = profile.data;
    if (!current) return;
    setForm({
      full_name: current.full_name ?? '',
      phone: current.phone ?? '',
      district: current.district ?? '',
      ds_division: current.ds_division ?? '',
      gn_division: current.gn_division ?? '',
      aga_office: current.aga_office ?? '',
    });
    setPrefs({
      area_unit: current.preferences?.area_unit ?? 'perches',
      notifications: current.preferences?.notifications ?? true,
    });
    setError(null);
    setNotice(null);
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (!form.full_name.trim()) {
      setError('Enter your full name.');
      return;
    }
    setSaving(true);
    try {
      await saveProfile(uid, {
        ...form,
        full_name: form.full_name.trim(),
        preferred_lang: 'en',
        preferences: { ...profile.data?.preferences, ...prefs, weather_auto: true },
      });
      setNotice('Profile saved.');
      profile.reload();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save your profile.');
    } finally {
      setSaving(false);
    }
  }

  async function onExport() {
    setExporting(true);
    setError(null);
    try {
      const [spaces, plans, health, milestones, current] = await Promise.all([
        fetchGrowingSpaces(uid),
        fetchPlans(uid),
        fetchHealthInvestigations(uid),
        fetchMilestones(uid),
        fetchProfile(uid),
      ]);
      downloadJson(`seed-export-${new Date().toISOString().slice(0, 10)}.json`, {
        exported_at: new Date().toISOString(),
        profile: current,
        growing_spaces: spaces,
        cultivation_plans: plans,
        health_investigations: health,
        milestone_verifications: milestones,
      });
      setNotice('Your data export has been downloaded.');
    } catch (exportError) {
      setError(exportError instanceof Error ? exportError.message : 'Could not export your data.');
    } finally {
      setExporting(false);
    }
  }

  function onResetDemo() {
    if (!window.confirm('Reset all demo data in this browser? This cannot be undone.')) return;
    resetDemoData();
    window.location.reload();
  }

  async function onSignOut() {
    try {
      await signOut(auth);
    } finally {
      navigate('/login', { replace: true });
    }
  }

  const name = form.full_name || profile.data?.full_name || user?.displayName || 'SEED user';

  return (
    <AppShell
      eyebrow="Settings"
      title="Account & preferences"
      subtitle="Your profile, measurement units and account actions."
      actions={
        <Link to="/dashboard" className="btn-secondary">
          Back to dashboard
        </Link>
      }
    >
      <div className="grid lg:grid-cols-3 gap-6 items-start">
        <form className="lg:col-span-2 surface-card p-5 md:p-6" onSubmit={onSave}>
          <div className="flex items-center gap-3 mb-5">
            <span className="w-12 h-12 rounded-full bg-leaf-dark text-on-leaf grid place-items-center font-semibold">
              {initials(name)}
            </span>
            <div className="min-w-0">
              <h2 className="font-headline text-headline-md text-ink truncate">{name}</h2>
              <p className="text-body-md text-ink-muted truncate">
                {user?.email ?? (demoDataMode ? 'demo@seed.lk' : 'No email')} · {role}
              </p>
            </div>
          </div>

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

          <h3 className="font-headline text-title-md text-ink mb-3">Personal details</h3>
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="form-field">
              <span className="form-label">Full name</span>
              <input
                className="app-input"
                value={form.full_name}
                onChange={(event) => setForm({ ...form, full_name: event.target.value })}
              />
            </label>
            <label className="form-field">
              <span className="form-label">Phone</span>
              <input
                className="app-input"
                value={form.phone}
                onChange={(event) => setForm({ ...form, phone: event.target.value })}
                placeholder="+94 7X XXX XXXX"
              />
            </label>
            <label className="form-field">
              <span className="form-label">District</span>
              <input
                className="app-input"
                value={form.district}
                onChange={(event) => setForm({ ...form, district: event.target.value })}
              />
            </label>
            <label className="form-field">
              <span className="form-label">AGA office</span>
              <input
                className="app-input"
                value={form.aga_office}
                onChange={(event) => setForm({ ...form, aga_office: event.target.value })}
              />
            </label>
            <label className="form-field">
              <span className="form-label">DS division</span>
              <input
                className="app-input"
                value={form.ds_division}
                onChange={(event) => setForm({ ...form, ds_division: event.target.value })}
              />
            </label>
            <label className="form-field">
              <span className="form-label">GN division</span>
              <input
                className="app-input"
                value={form.gn_division}
                onChange={(event) => setForm({ ...form, gn_division: event.target.value })}
              />
            </label>
          </div>

          <div className="my-5 border-t border-outline-subtle" />

          <h3 className="font-headline text-title-md text-ink mb-3">Preferences</h3>
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="form-field">
              <span className="form-label">Language</span>
              <select className="app-select" value="en" disabled>
                <option value="en">English</option>
              </select>
            </label>
            <label className="form-field">
              <span className="form-label">Preferred area unit</span>
              <select
                className="app-select"
                value={prefs.area_unit}
                onChange={(event) => setPrefs({ ...prefs, area_unit: event.target.value as AreaUnit })}
              >
                {AREA_UNITS.map((unit) => (
                  <option key={unit.value} value={unit.value}>
                    {unit.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="mt-3 flex items-start gap-2.5 rounded-xl border border-outline-subtle bg-surface-soft p-3 cursor-pointer">
            <input
              type="checkbox"
              className="mt-0.5 rounded border-outline-subtle text-leaf focus:ring-leaf"
              checked={prefs.notifications}
              onChange={(event) => setPrefs({ ...prefs, notifications: event.target.checked })}
            />
            <span>
              <span className="block text-label-md font-semibold text-ink">Task and check-in reminders</span>
              <span className="block text-label-md text-ink-muted">
                Weather stays automatic and cannot be set manually.
              </span>
            </span>
          </label>

          <div className="mt-5 flex items-center justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={resetFields}>
              Reset fields
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </form>

        <div className="flex flex-col gap-6">
          <section className="surface-card p-5">
            <h2 className="font-headline text-headline-md text-ink mb-1">Account</h2>
            <p className="text-body-md text-ink-muted mb-3">
              {firebaseConfigured
                ? 'Signed in with Firebase Authentication.'
                : 'Running in local preview mode. Add a Firebase .env to use real accounts.'}
            </p>
            <dl className="flex flex-col gap-2 text-body-md">
              <div className="flex justify-between gap-3">
                <dt className="text-ink-muted">Email</dt>
                <dd className="text-ink font-semibold truncate">{user?.email ?? (demoDataMode ? 'demo@seed.lk' : '—')}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-muted">Role</dt>
                <dd className="text-ink font-semibold capitalize">{role}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-muted">Member since</dt>
                <dd className="text-ink font-semibold">{formatDate(profile.data?.created_at)}</dd>
              </div>
            </dl>
            <div className="mt-4 flex flex-col gap-2">
              <button type="button" className="btn-secondary" onClick={onExport} disabled={exporting}>
                {exporting ? 'Preparing…' : 'Export my data (JSON)'}
              </button>
              <button type="button" className="btn-secondary" onClick={onSignOut}>
                Sign out
              </button>
            </div>
          </section>

          {demoDataMode && (
            <section className="surface-card p-5">
              <h2 className="font-headline text-headline-md text-ink mb-1">Preview data</h2>
              <p className="text-body-md text-ink-muted mb-3">
                Demo records are stored in this browser. Reset them to start from a clean sample.
              </p>
              <button type="button" className="btn-ghost text-red-alert px-0" onClick={onResetDemo}>
                Reset demo data
              </button>
            </section>
          )}

          <section className="surface-card p-5">
            <h2 className="font-headline text-headline-md text-ink mb-1">Need help?</h2>
            <p className="text-body-md text-ink-muted">
              Contact your local agriculture officer or the SEED support desk for account changes such as
              officer access.
            </p>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
