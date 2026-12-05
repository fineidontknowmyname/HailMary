import { evidenceLabel } from '../lib/learningEvidence';
import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Target, ShieldCheck, ShieldAlert, Circle } from 'lucide-react';
import type { Intel } from '@hailmary/types';
import { useProgress } from '../hooks/useProgress';
import { useBoundStore } from '../store/useBoundStore';
import { useAppTheme } from '../lib/ThemeProvider';
import { ChallengeModal } from '../components/ChallengeModal';
import { StatusMessage } from '../components/ui/StatusMessage';

function relativeAge(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const days = Math.floor((Date.now() - then) / 86_400_000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  if (days < 30) return `${Math.floor(days / 7)} weeks ago`;
  if (days < 365) return `${Math.floor(days / 30)} months ago`;
  return `${Math.floor(days / 365)} years ago`;
}

type Verification = 'ai' | 'objective' | 'legacy' | 'self' | 'unknown';
function classify(entry: { evidenceType?: string }): Verification {
  switch (entry.evidenceType) {
    case 'ai_reviewed': return 'ai';
    case 'server_graded': return 'objective';
    case 'self_reported': return 'self';
    case 'legacy_unverified': return 'legacy';
    default: return 'unknown';
  }
}

const STALE_AFTER_DAYS = 21;

function isStale(iso: string): boolean {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return false;
  return Date.now() - then > STALE_AFTER_DAYS * 86_400_000;
}

export default function MissionLog() {
  const { theme } = useAppTheme();
  const { entries, refresh, loading, error } = useProgress();
  const { intel, fetchIntel } = useBoundStore();
  const [retestIntel, setRetestIntel] = useState<Intel | null>(null);

  useEffect(() => {
    if (intel.length === 0) fetchIntel();
  }, [intel.length, fetchIntel]);

  const intelById = useMemo(() => {
    const map = new Map<string, Intel>();
    intel.forEach((i) => map.set(i.id, i));
    return map;
  }, [intel]);

  const rows = useMemo(() => {
    return [...entries]
      .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime())
      .map((entry) => ({
        entry,
        resource: intelById.get(entry.intelId) ?? null,
        state: classify(entry),
      }));
  }, [entries, intelById]);

  const badge = (state: Verification, completedAt: string) => {
    if ((state === 'legacy' || state === 'unknown')) {
      return {
        icon: <ShieldAlert className="h-4 w-4" />,
        label: state === 'unknown' ? 'Unknown evidence' : 'Unverified history',
        color: 'var(--warning)',
        note: 'Historical provenance is uncertain; this is not verified achievement.',
      };
    }
    if (state === 'self') {
      return {
        icon: <Circle className="h-4 w-4" />,
        label: 'Self-reported',
        color: theme.muted,
        note: 'Marked done without a Feynman checkpoint.',
      };
    }
    if (state === 'objective') return { icon: <ShieldCheck className="h-4 w-4" />, label: evidenceLabel('server_graded'), color: theme.muted, note: 'Evaluated against a specific task; this does not establish whole-course mastery.' };
    return {
      icon: <ShieldCheck className="h-4 w-4" />,
      label: evidenceLabel('ai_reviewed'),
      color: 'var(--green)',
      note: isStale(completedAt) ? 'Older AI feedback; consider a refresher.' : 'AI feedback is not independent certification.',
    };
  };

  return (
    <div className="mx-auto max-w-4xl py-8 px-4 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="flex items-center gap-3 text-3xl font-bold" style={{ color: theme.heading }}>
          <Target className="h-8 w-8" style={{ color: theme.accentText }} />
          Mission Log
        </h1>
        <p className="mt-2" style={{ color: theme.muted }}>
          Your saved completions and the evidence behind them. Self-report, AI feedback, and historical records stay distinct.
        </p>
      </div>

      {loading ? (
        <div className="mission-loading" role="status" aria-label="Loading mission history">
          <span /><span /><span />
        </div>
      ) : error ? (
        <StatusMessage
          tone="error"
          message={error}
          action={<button type="button" className="reference-outline" onClick={() => void refresh()}>Retry</button>}
        />
      ) : rows.length === 0 ? (
        <div
          className="reference-panel py-16 text-center font-mono text-sm"
          style={{ color: theme.muted }}
        >
          No saved completions yet. Mark a resource studied in Learning Path or submit a supported checkpoint. Self-reports and reviewed evidence are labelled separately.
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map(({ entry, resource, state }) => {
            const b = badge(state, entry.completedAt);
            const canRetest = Boolean(resource);
            const emphasise = (state === 'legacy' || state === 'unknown') || (state === 'ai' && isStale(entry.completedAt));

            return (
              <li
                key={entry.intelId}
                className="reference-panel p-4 sm:p-5"
                style={{
                  background: theme.cardBg,
                  borderColor: emphasise ? b.color : theme.cardBorder,
                }}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-base font-bold" style={{ color: theme.heading }}>
                      {resource?.title ?? 'Unknown resource'}
                    </h2>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs" style={{ color: theme.muted }}>
                      <span
                        className="inline-flex items-center gap-1 font-semibold uppercase tracking-wide"
                        style={{ color: b.color }}
                      >
                        {b.icon}
                        {b.label}
                      </span>
                      <span>completed {relativeAge(entry.completedAt)}</span>
                    </div>
                    {b.note && (
                      <p className="mt-2 text-xs" style={{ color: theme.muted }}>{b.note}</p>
                    )}
                  </div>

                  {canRetest && (
                    <button
                      onClick={() => setRetestIntel(resource)}
                      className={`shrink-0 px-4 py-2 text-sm font-semibold ${emphasise ? 'reference-primary' : 'reference-outline'}`}
                      style={
                        emphasise
                          ? { background: theme.accentText, color: theme.bgBase, borderColor: theme.accentText }
                          : { background: theme.bgBase, color: theme.accentText, borderColor: theme.accentBorder }
                      }
                    >
                      {state === 'ai' ? 'Get fresh feedback' : 'Get AI feedback'}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <AnimatePresence>
        {retestIntel && (
          <ChallengeModal
            intel={retestIntel}
            mode="retest"
            onClose={() => setRetestIntel(null)}
            onSuccess={() => refresh()}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
