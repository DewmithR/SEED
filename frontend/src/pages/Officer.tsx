import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../auth/AuthProvider';
import {
  DEMO_OFFICER_UID,
  demoDataMode,
  fetchMilestoneQueue,
  fetchProfiles,
  reviewMilestone,
} from '../lib/data';
import { formatDateTime, formatDistance, initials } from '../lib/format';
import { useAsyncData } from '../lib/useAsyncData';
import type { MilestoneVerification, OfficerDecision } from '../types';

type Filter = 'pending' | 'approved' | 'flagged' | 'all';

const FILTERS: Array<{ value: Filter; label: string }> = [
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'flagged', label: 'Flagged' },
  { value: 'all', label: 'All' },
];

const DECISION_CLASS: Record<OfficerDecision, string> = {
  pending: 'badge badge-amber',
  approved: 'badge badge-green',
  flagged: 'badge badge-red',
};

export default function Officer() {
  const { user, role } = useAuth();
  const queue = useAsyncData(() => fetchMilestoneQueue(), []);
  const [filter, setFilter] = useState<Filter>('pending');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const rows = queue.data ?? [];
  const uids = useMemo(() => [...new Set(rows.map((row) => row.user_id))], [rows]);
  const profiles = useAsyncData(() => fetchProfiles(uids), [uids.join(',')]);

  const counts = useMemo(() => {
    const base: Record<Filter, number> = { pending: 0, approved: 0, flagged: 0, all: rows.length };
    for (const row of rows) {
      const decision = row.officer_decision ?? 'pending';
      base[decision] += 1;
    }
    return base;
  }, [rows]);

  const filtered = rows.filter((row) => {
    if (filter === 'all') return true;
    return (row.officer_decision ?? 'pending') === filter;
  });

  async function onReview(item: MilestoneVerification, decision: 'approved' | 'flagged') {
    const officerUid = user?.uid ?? DEMO_OFFICER_UID;
    const officerName =
      profiles.data?.[officerUid]?.full_name ?? user?.displayName ?? 'Agriculture officer';
    setBusyId(item.id);
    setError(null);
    try {
      await reviewMilestone(item.id, decision, notes[item.id] ?? '', officerUid, officerName);
      setNotes((current) => ({ ...current, [item.id]: '' }));
      queue.reload();
    } catch (reviewError) {
      setError(reviewError instanceof Error ? reviewError.message : 'Could not save this decision.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <AppShell
      wide
      eyebrow="Officer portal"
      title="Verification queue"
      subtitle="Review farmer milestone photos, GPS distance and stage evidence."
      actions={
        <Link to="/dashboard" className="btn-secondary">
          Back to dashboard
        </Link>
      }
    >
      {demoDataMode && role !== 'officer' && (
        <div className="mb-5 rounded-2xl border border-amber-solid/40 bg-amber-tint text-on-amber-tint px-4 py-3 text-body-md">
          You are previewing the officer portal as a grower. In production this page requires the{' '}
          <code>role: officer</code> custom claim enforced by Firestore rules.
        </div>
      )}

      {error && (
        <div className="mb-5 rounded-2xl border border-red-alert/40 bg-red-alert-tint text-on-red-alert-tint px-4 py-3 text-body-md">
          {error}
        </div>
      )}

      <div className="grid grid-cols-3 gap-3 mb-6 max-w-xl">
        <div className="surface-card p-4">
          <p className="font-headline text-headline-md text-ink">{counts.pending}</p>
          <p className="text-label-md text-ink-muted">Pending</p>
        </div>
        <div className="surface-card p-4">
          <p className="font-headline text-headline-md text-ink">{counts.approved}</p>
          <p className="text-label-md text-ink-muted">Approved</p>
        </div>
        <div className="surface-card p-4">
          <p className="font-headline text-headline-md text-ink">{counts.flagged}</p>
          <p className="text-label-md text-ink-muted">Flagged</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-5">
        {FILTERS.map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => setFilter(item.value)}
            className={`px-3.5 py-1.5 rounded-full text-label-md border transition-colors ${
              filter === item.value
                ? 'bg-ink text-on-ink border-ink'
                : 'bg-surface-soft text-ink-muted border-outline-subtle hover:text-ink'
            }`}
          >
            {item.label} <span className="opacity-70">({counts[item.value]})</span>
          </button>
        ))}
        <button type="button" className="btn-ghost ml-auto px-3 py-1.5" onClick={() => queue.reload()}>
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            refresh
          </span>
          Refresh
        </button>
      </div>

      {queue.loading ? (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-72 rounded-2xl bg-surface-muted animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="surface-card p-10 text-center">
          <span className="w-12 h-12 rounded-full bg-leaf-tint text-on-leaf-tint grid place-items-center mx-auto mb-3">
            <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
              task_alt
            </span>
          </span>
          <p className="font-headline text-title-md text-ink">Nothing in this queue</p>
          <p className="text-body-md text-ink-muted mt-1">
            {filter === 'pending'
              ? 'All submitted check-ins have been reviewed.'
              : 'No check-ins with this status yet.'}
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((item) => {
            const decision = item.officer_decision ?? 'pending';
            const farmer =
              item.farmer_name ||
              profiles.data?.[item.user_id]?.full_name ||
              `Farmer ${item.user_id.slice(0, 6)}`;
            const isBusy = busyId === item.id;
            return (
              <article key={item.id} className="surface-card overflow-hidden flex flex-col">
                {item.photo_url ? (
                  <a
                    href={item.photo_url}
                    target="_blank"
                    rel="noreferrer"
                    className="block bg-surface-muted"
                    title="Open full photo"
                  >
                    <img src={item.photo_url} alt={`${farmer} check-in`} className="w-full h-44 object-cover" />
                  </a>
                ) : (
                  <div className="h-44 bg-surface-muted grid place-items-center text-ink-muted">
                    No photo
                  </div>
                )}
                <div className="p-4 flex flex-col gap-3 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="w-7 h-7 rounded-full bg-leaf-dark text-on-leaf grid place-items-center text-[10px] font-semibold shrink-0">
                          {initials(farmer)}
                        </span>
                        <p className="text-label-md font-semibold text-ink truncate">{farmer}</p>
                      </div>
                      <p className="text-label-md text-ink-muted mt-1 truncate">
                        {item.crop_name ?? 'Crop'} · {item.space_name ?? 'Growing space'}
                      </p>
                    </div>
                    <span className={DECISION_CLASS[decision]}>
                      {decision === 'pending' ? 'Pending' : decision === 'approved' ? 'Approved' : 'Flagged'}
                    </span>
                  </div>

                  <dl className="grid grid-cols-2 gap-2 text-label-md">
                    <div className="rounded-xl bg-surface-soft border border-outline-subtle px-2.5 py-2">
                      <dt className="text-ink-muted">Stage</dt>
                      <dd className="text-ink font-semibold capitalize">{item.stage}</dd>
                    </div>
                    <div className="rounded-xl bg-surface-soft border border-outline-subtle px-2.5 py-2">
                      <dt className="text-ink-muted">GPS distance</dt>
                      <dd className="text-ink font-semibold">{formatDistance(item.distance_from_plot_m)}</dd>
                    </div>
                  </dl>

                  <p className="text-label-md text-ink-muted">
                    {item.district ? `${item.district} · ` : ''}
                    {formatDateTime(item.captured_at)}
                  </p>

                  {item.captured_lat !== undefined && item.captured_lng !== undefined && (
                    <a
                      href={`https://www.google.com/maps?q=${item.captured_lat},${item.captured_lng}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-label-md text-leaf hover:underline"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        map
                      </span>
                      View capture location
                    </a>
                  )}

                  {item.officer_notes && (
                    <p className="text-label-md text-ink-muted rounded-xl bg-surface-soft border border-outline-subtle px-2.5 py-2">
                      Note: {item.officer_notes}
                    </p>
                  )}

                  <label className="form-field">
                    <span className="form-label">Officer note (optional)</span>
                    <input
                      className="app-input"
                      value={notes[item.id] ?? ''}
                      onChange={(event) =>
                        setNotes((current) => ({ ...current, [item.id]: event.target.value }))
                      }
                      placeholder="Reason or follow-up action"
                    />
                  </label>

                  <div className="flex items-center gap-2 mt-auto">
                    <button
                      type="button"
                      className="btn-primary flex-1 px-3 py-2"
                      disabled={isBusy}
                      onClick={() => onReview(item, 'approved')}
                    >
                      <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                        check
                      </span>
                      Approve
                    </button>
                    <button
                      type="button"
                      className="btn-secondary flex-1 px-3 py-2 text-red-alert"
                      disabled={isBusy}
                      onClick={() => onReview(item, 'flagged')}
                    >
                      <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                        flag
                      </span>
                      Flag
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
