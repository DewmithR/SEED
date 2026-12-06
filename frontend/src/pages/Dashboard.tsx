import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Timestamp } from 'firebase/firestore';
import { AppShell } from '../components/AppShell';
import { Modal } from '../components/Modal';
import { useAuth } from '../auth/AuthProvider';
import {
  createPlan,
  deleteGrowingSpace,
  deletePlan,
  demoDataMode,
  DEMO_UID,
  fetchGrowingSpaces,
  fetchHealthInvestigations,
  fetchMilestoneQueue,
  fetchMilestones,
  fetchPlans,
  fetchProfile,
} from '../lib/data';
import {
  daysFromNow,
  formatArea,
  formatDate,
  formatDistance,
  greetingForHour,
  SPACE_TYPE_LABELS,
} from '../lib/format';
import { useAsyncData } from '../lib/useAsyncData';
import type { CultivationPlan, PlanStatus, VerificationStatus } from '../types';

const VERIFICATION_LABEL: Record<VerificationStatus, string> = {
  unverified: 'Not submitted',
  pending: 'Awaiting review',
  verified: 'Verified',
  flagged: 'Flagged',
};

const VERIFICATION_CLASS: Record<VerificationStatus, string> = {
  unverified: 'badge badge-neutral',
  pending: 'badge badge-amber',
  verified: 'badge badge-green',
  flagged: 'badge badge-red',
};

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDaysIso(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function toTimestamp(iso: string): Timestamp | undefined {
  if (!iso) return undefined;
  const date = new Date(`${iso}T00:00:00`);
  return Number.isNaN(date.getTime()) ? undefined : Timestamp.fromDate(date);
}

export default function Dashboard() {
  const { user, role } = useAuth();
  const uid = user?.uid ?? (demoDataMode ? DEMO_UID : '');

  const profile = useAsyncData(() => fetchProfile(uid), [uid]);
  const spaces = useAsyncData(() => fetchGrowingSpaces(uid), [uid]);
  const plans = useAsyncData(() => fetchPlans(uid), [uid]);
  const health = useAsyncData(() => fetchHealthInvestigations(uid), [uid]);
  const milestones = useAsyncData(() => fetchMilestones(uid), [uid]);
  const queue = useAsyncData(
    () => (role === 'officer' || demoDataMode ? fetchMilestoneQueue() : Promise.resolve([])),
    [role],
  );

  const [planOpen, setPlanOpen] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [planForm, setPlanForm] = useState({
    space_id: '',
    crop_id: '',
    start_date: todayIso(),
    expected_harvest_date: addDaysIso(90),
    status: 'active' as PlanStatus,
  });

  const spaceRows = spaces.data ?? [];
  const planRows = plans.data ?? [];
  const healthRows = health.data ?? [];
  const milestoneRows = milestones.data ?? [];
  const queueRows = queue.data ?? [];

  useEffect(() => {
    if (planOpen && !planForm.space_id && spaceRows.length) {
      setPlanForm((current) => ({ ...current, space_id: spaceRows[0].id }));
    }
  }, [planOpen, planForm.space_id, spaceRows]);

  const activePlans = planRows.filter((plan) => plan.status === 'active');
  const pendingChecks = milestoneRows.filter((item) => item.officer_decision === 'pending');
  const pendingOfficer = queueRows.filter((item) => item.officer_decision === 'pending');
  const firstName = (profile.data?.full_name || user?.displayName || 'farmer').split(' ')[0];
  const greeting = greetingForHour(new Date().getHours());

  const activity = useMemo(() => {
    const entries: Array<{ id: string; when: number; title: string; detail: string; icon: string }> = [];
    for (const item of healthRows) {
      entries.push({
        id: `health-${item.id}`,
        when: item.created_at?.toMillis() ?? 0,
        title: 'Plant health report saved',
        detail: item.symptoms_detected.slice(0, 2).join(', ') || 'Photo submitted',
        icon: 'health_and_safety',
      });
    }
    for (const item of milestoneRows) {
      entries.push({
        id: `ms-${item.id}`,
        when: item.captured_at?.toMillis() ?? 0,
        title:
          item.officer_decision === 'approved'
            ? 'Check-in approved'
            : item.officer_decision === 'flagged'
              ? 'Check-in flagged'
              : 'Check-in submitted',
        detail: `${item.stage} stage · ${formatDistance(item.distance_from_plot_m)} from plot`,
        icon: 'fact_check',
      });
    }
    for (const plan of planRows) {
      if (!plan.created_at) continue;
      entries.push({
        id: `plan-${plan.id}`,
        when: plan.created_at.toMillis(),
        title: 'Crop plan created',
        detail: plan.crop_id,
        icon: 'agriculture',
      });
    }
    return entries.sort((a, b) => b.when - a.when).slice(0, 5);
  }, [healthRows, milestoneRows, planRows]);

  function refreshAll() {
    spaces.reload();
    plans.reload();
    health.reload();
    milestones.reload();
    queue.reload();
  }

  function openPlanModal() {
    setPlanError(null);
    setPlanForm({
      space_id: spaceRows[0]?.id ?? '',
      crop_id: '',
      start_date: todayIso(),
      expected_harvest_date: addDaysIso(90),
      status: 'active',
    });
    setPlanOpen(true);
  }

  async function onCreatePlan(event: FormEvent) {
    event.preventDefault();
    setPlanError(null);
    if (!planForm.space_id) {
      setPlanError('Add a growing space first.');
      return;
    }
    if (!planForm.crop_id.trim()) {
      setPlanError('Enter the crop you are growing.');
      return;
    }
    setSaving(true);
    try {
      await createPlan({
        user_id: uid,
        space_id: planForm.space_id,
        crop_id: planForm.crop_id.trim(),
        status: planForm.status,
        start_date: toTimestamp(planForm.start_date),
        expected_harvest_date: toTimestamp(planForm.expected_harvest_date),
        verification_status: 'unverified',
      });
      setPlanOpen(false);
      refreshAll();
    } catch (error) {
      setPlanError(error instanceof Error ? error.message : 'Could not save this crop plan.');
    } finally {
      setSaving(false);
    }
  }

  async function onDeleteSpace(id: string, name: string) {
    if (!window.confirm(`Delete "${name}" and its crop plans? This cannot be undone.`)) return;
    try {
      await deleteGrowingSpace(id, uid);
      refreshAll();
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Could not delete this space.');
    }
  }

  async function onDeletePlan(plan: CultivationPlan) {
    if (!window.confirm(`Delete the ${plan.crop_id} plan?`)) return;
    try {
      await deletePlan(plan.id);
      refreshAll();
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Could not delete this plan.');
    }
  }

  const loading = spaces.loading || plans.loading;
  const error = spaces.error || plans.error || health.error || milestones.error;

  return (
    <AppShell
      eyebrow="Grower dashboard"
      title={`${greeting}, ${firstName}`}
      subtitle={`${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })} · ${
        spaceRows.length
      } growing ${spaceRows.length === 1 ? 'space' : 'spaces'} · ${activePlans.length} active ${
        activePlans.length === 1 ? 'crop' : 'crops'
      }`}
      actions={
        <>
          <Link to="/onboarding/plot" className="btn-primary">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add
            </span>
            Add growing space
          </Link>
          <button type="button" className="btn-secondary" onClick={openPlanModal}>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              agriculture
            </span>
            Add crop plan
          </button>
        </>
      }
    >
      {error && (
        <div className="mb-5 rounded-2xl border border-red-alert/40 bg-red-alert-tint text-on-red-alert-tint px-4 py-3 text-body-md flex items-center justify-between gap-3">
          <span>{error}</span>
          <button type="button" className="underline font-semibold" onClick={refreshAll}>
            Retry
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 mb-6">
        <StatCard icon="landscape" label="Growing spaces" value={spaceRows.length} loading={spaces.loading} />
        <StatCard icon="agriculture" label="Active crops" value={activePlans.length} loading={plans.loading} />
        <StatCard
          icon="fact_check"
          label="Check-ins pending"
          value={pendingChecks.length}
          loading={milestones.loading}
        />
        <StatCard
          icon="health_and_safety"
          label="Health reports"
          value={healthRows.length}
          loading={health.loading}
        />
      </div>

      <div className="grid lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 flex flex-col gap-6">
          <section className="surface-card p-5">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="font-headline text-headline-md text-ink">Your growing spaces</h2>
                <p className="text-body-md text-ink-muted">Land, water and budget records.</p>
              </div>
              <Link to="/onboarding/plot" className="text-label-md text-leaf hover:underline">
                Manage
              </Link>
            </div>

            {loading ? (
              <LoadingRows />
            ) : spaceRows.length === 0 ? (
              <EmptyState
                icon="landscape"
                title="No growing spaces yet"
                body="Add your plot, backyard beds or grow bags to start planning crops and check-ins."
                action={
                  <Link to="/onboarding/plot" className="btn-primary">
                    Add your first space
                  </Link>
                }
              />
            ) : (
              <div className="grid sm:grid-cols-2 gap-3">
                {spaceRows.map((space) => {
                  const crops = planRows.filter(
                    (plan) => plan.space_id === space.id && plan.status === 'active',
                  );
                  return (
                    <article key={space.id} className="rounded-2xl border border-outline-subtle bg-surface-soft p-4 flex flex-col gap-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-headline text-title-md text-ink truncate">{space.space_name}</h3>
                          <p className="text-label-md text-ink-muted mt-0.5">
                            {formatArea(space.area_value, space.area_unit)} · {SPACE_TYPE_LABELS[space.space_type]}
                          </p>
                        </div>
                        <span className={crops.length ? 'badge badge-green' : 'badge badge-neutral'}>
                          {crops.length} {crops.length === 1 ? 'crop' : 'crops'}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-label-md text-ink-muted">
                        <span className="inline-flex items-center gap-1">
                          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                            location_on
                          </span>
                          {[space.gn_division, space.district].filter(Boolean).join(', ') || 'Location not set'}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                            wb_sunny
                          </span>
                          {space.sunlight_hours}h sunlight
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-auto pt-1">
                        <Link to={`/onboarding/plot?edit=${space.id}`} className="btn-secondary px-3 py-1.5">
                          Edit
                        </Link>
                        <button
                          type="button"
                          className="btn-ghost px-3 py-1.5 text-red-alert"
                          onClick={() => onDeleteSpace(space.id, space.space_name)}
                        >
                          Delete
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <section className="surface-card p-5">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="font-headline text-headline-md text-ink">Crop plans</h2>
                <p className="text-body-md text-ink-muted">Track the season and submit milestone check-ins.</p>
              </div>
              <button type="button" className="text-label-md text-leaf hover:underline" onClick={openPlanModal}>
                Add plan
              </button>
            </div>

            {plans.loading ? (
              <LoadingRows />
            ) : planRows.length === 0 ? (
              <EmptyState
                icon="agriculture"
                title="No crop plans yet"
                body="Choose a growing space and add the crop you are cultivating this season."
                action={
                  <button type="button" className="btn-primary" onClick={openPlanModal}>
                    Add crop plan
                  </button>
                }
              />
            ) : (
              <div className="flex flex-col divide-y divide-outline-subtle">
                {planRows.map((plan) => {
                  const space = spaceRows.find((item) => item.id === plan.space_id);
                  const days = daysFromNow(plan.expected_harvest_date);
                  return (
                    <div key={plan.id} className="py-3 first:pt-0 last:pb-0 flex flex-wrap items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-ink truncate">{plan.crop_id}</p>
                          <span className={VERIFICATION_CLASS[plan.verification_status]}>
                            {VERIFICATION_LABEL[plan.verification_status]}
                          </span>
                        </div>
                        <p className="text-label-md text-ink-muted mt-1">
                          {space?.space_name ?? 'Growing space removed'} · planted {formatDate(plan.start_date)}
                          {days !== null && days >= 0 ? ` · ${days} days to harvest` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Link to={`/milestone/${plan.id}`} className="btn-secondary px-3 py-1.5">
                          Check in
                        </Link>
                        <button
                          type="button"
                          className="btn-ghost p-2 text-red-alert"
                          title="Delete plan"
                          onClick={() => onDeletePlan(plan)}
                        >
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                            delete
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <div className="flex flex-col gap-6">
          <section className="surface-card p-5">
            <h2 className="font-headline text-headline-md text-ink mb-1">Quick actions</h2>
            <p className="text-body-md text-ink-muted mb-4">Everything important, one tap away.</p>
            <div className="grid grid-cols-2 gap-2">
              <QuickAction to="/onboarding/plot" icon="add_location_alt" label="Add plot" />
              <QuickAction to="/plant-health" icon="photo_camera" label="Health check" />
              <QuickAction to="/onboarding/plot" icon="water_drop" label="Water & soil" />
              <QuickAction to="/settings" icon="tune" label="Settings" />
            </div>
          </section>

          {(role === 'officer' || demoDataMode) && (
            <section className="surface-card p-5">
              <div className="flex items-start justify-between gap-2 mb-2">
                <div>
                  <h2 className="font-headline text-headline-md text-ink">Officer queue</h2>
                  <p className="text-body-md text-ink-muted">Milestone check-ins awaiting a decision.</p>
                </div>
                <span className="badge badge-amber">{pendingOfficer.length}</span>
              </div>
              <Link
                to="/officer"
                className="mt-3 inline-flex items-center gap-1.5 text-label-md font-semibold text-leaf hover:underline"
              >
                Open officer portal
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
            </section>
          )}

          <section className="surface-card p-5">
            <h2 className="font-headline text-headline-md text-ink mb-4">Recent activity</h2>
            {activity.length === 0 ? (
              <p className="text-body-md text-ink-muted">Your saved reports and check-ins will appear here.</p>
            ) : (
              <ol className="flex flex-col gap-3">
                {activity.map((item) => (
                  <li key={item.id} className="flex gap-3">
                    <span className="w-8 h-8 rounded-full bg-leaf-tint text-on-leaf-tint grid place-items-center shrink-0">
                      <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                        {item.icon}
                      </span>
                    </span>
                    <div className="min-w-0">
                      <p className="text-label-md font-semibold text-ink">{item.title}</p>
                      <p className="text-label-md text-ink-muted truncate">{item.detail}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>

      <Modal
        open={planOpen}
        title="Add a crop plan"
        description="Track one crop for the season. You can submit milestone check-ins once it is saved."
        onClose={() => setPlanOpen(false)}
      >
        <form className="flex flex-col gap-4" onSubmit={onCreatePlan}>
          {planError && (
            <p className="rounded-xl bg-red-alert-tint text-on-red-alert-tint px-3 py-2 text-body-md">
              {planError}
            </p>
          )}
          <label className="form-field">
            <span className="form-label">Growing space</span>
            <select
              className="app-select"
              value={planForm.space_id}
              onChange={(event) => setPlanForm({ ...planForm, space_id: event.target.value })}
            >
              <option value="">Select a space</option>
              {spaceRows.map((space) => (
                <option key={space.id} value={space.id}>
                  {space.space_name} ({formatArea(space.area_value, space.area_unit)})
                </option>
              ))}
            </select>
          </label>
          <label className="form-field">
            <span className="form-label">Crop</span>
            <input
              className="app-input"
              value={planForm.crop_id}
              onChange={(event) => setPlanForm({ ...planForm, crop_id: event.target.value })}
              placeholder="e.g. Nadu rice (BG 300), Tomato, Maize"
            />
          </label>
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="form-field">
              <span className="form-label">Planting date</span>
              <input
                type="date"
                className="app-input"
                value={planForm.start_date}
                onChange={(event) => setPlanForm({ ...planForm, start_date: event.target.value })}
              />
            </label>
            <label className="form-field">
              <span className="form-label">Expected harvest</span>
              <input
                type="date"
                className="app-input"
                value={planForm.expected_harvest_date}
                onChange={(event) => setPlanForm({ ...planForm, expected_harvest_date: event.target.value })}
              />
            </label>
          </div>
          <label className="form-field">
            <span className="form-label">Status</span>
            <select
              className="app-select"
              value={planForm.status}
              onChange={(event) => setPlanForm({ ...planForm, status: event.target.value as PlanStatus })}
            >
              <option value="active">Active</option>
              <option value="planned">Planned</option>
            </select>
          </label>
          <div className="flex items-center justify-end gap-2 pt-1">
            <button type="button" className="btn-secondary" onClick={() => setPlanOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={saving || !spaceRows.length}>
              {saving ? 'Saving…' : 'Save crop plan'}
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}

function StatCard({
  icon,
  label,
  value,
  loading,
}: {
  icon: string;
  label: string;
  value: number;
  loading: boolean;
}) {
  return (
    <article className="surface-card p-4 flex items-center gap-3">
      <span className="w-10 h-10 rounded-xl bg-leaf-tint text-on-leaf-tint grid place-items-center shrink-0">
        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
          {icon}
        </span>
      </span>
      <div className="min-w-0">
        <p className="font-headline text-headline-md text-ink leading-tight">{loading ? '—' : value}</p>
        <p className="text-label-md text-ink-muted truncate">{label}</p>
      </div>
    </article>
  );
}

function QuickAction({ to, icon, label }: { to: string; icon: string; label: string }) {
  return (
    <Link
      to={to}
      className="rounded-xl border border-outline-subtle bg-surface-soft px-3 py-3 flex flex-col gap-2 text-label-md font-semibold text-ink hover:border-leaf/50 transition-colors"
    >
      <span className="material-symbols-outlined text-[20px] text-leaf" aria-hidden="true">
        {icon}
      </span>
      {label}
    </Link>
  );
}

function LoadingRows() {
  return (
    <div className="flex flex-col gap-2" aria-live="polite" aria-busy="true">
      <div className="h-16 rounded-xl bg-surface-muted animate-pulse" />
      <div className="h-16 rounded-xl bg-surface-muted animate-pulse" />
    </div>
  );
}

function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: string;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-outline-subtle bg-surface-soft px-5 py-8 text-center flex flex-col items-center gap-2">
      <span className="w-11 h-11 rounded-full bg-leaf-tint text-on-leaf-tint grid place-items-center">
        <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
          {icon}
        </span>
      </span>
      <p className="font-headline text-title-md text-ink">{title}</p>
      <p className="text-body-md text-ink-muted max-w-sm">{body}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
