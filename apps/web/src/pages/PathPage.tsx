import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Route, ArrowUp, ArrowDown, X, Play, Trash2 } from 'lucide-react';
import type { Intel, LearningPath } from '@hailmary/types';
import { api } from '../lib/api';
import { useAuth } from '../auth/useAuth';
import { useProgress } from '../hooks/useProgress';
import { useBoundStore } from '../store/useBoundStore';
import { useAppTheme } from '../lib/ThemeProvider';
import SessionManager from '../components/SessionManager';
import { StatusMessage } from '../components/ui/StatusMessage';

export default function PathPage() {
  const { theme } = useAppTheme();
  const { user } = useAuth();
  const { completed, entries, refresh } = useProgress();
  const { intel, fetchIntel } = useBoundStore();

  const [paths, setPaths] = useState<LearningPath[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [activeResource, setActiveResource] = useState<Intel | null>(null);
  const [newDomain, setNewDomain] = useState('');
  const [newGoal, setNewGoal] = useState('');

  const loadPaths = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const rows = await api.get<LearningPath[]>('/api/paths');
      setPaths(rows);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Learning paths could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPaths();
  }, [loadPaths, user?.id]);

  useEffect(() => {
    if (intel.length === 0) void fetchIntel();
  }, [intel.length, fetchIntel]);

  const intelById = useMemo(() => {
    const m = new Map<string, Intel>();
    intel.forEach((i) => m.set(i.id, i));
    return m;
  }, [intel]);

  const verifiedById = useMemo(() => {
    const m = new Map<string, string | undefined>();
    entries.forEach((e) => m.set(e.intelId, e.evidenceType));
    return m;
  }, [entries]);

  const domains = useMemo(() => {
    const set = new Set<string>();
    intel.forEach((i) => (i.domains ?? []).forEach((d) => set.add(d)));
    return [...set].sort();
  }, [intel]);

  const path = paths[0] ?? null;

  const nodes = useMemo(() => {
    if (!path) return [];
    return path.path_order
      .map((id) => intelById.get(id))
      .filter((r): r is Intel => Boolean(r));
  }, [path, intelById]);

  const upNextIndex = nodes.findIndex((n) => !completed.has(n.id));
  const doneCount = nodes.filter((n) => completed.has(n.id)).length;

  const createPath = async () => {
    if (!newDomain.trim()) return;
    setBusy(true);
    setActionError(null);
    try {
      await api.post('/api/paths', { domain: newDomain.trim(), goal: newGoal.trim() || undefined });
      setNewDomain('');
      setNewGoal('');
      await loadPaths();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'The learning path could not be created.');
    } finally {
      setBusy(false);
    }
  };

  const saveOrder = async (order: string[]) => {
    if (!path) return;
    setPaths([{ ...path, path_order: order }, ...paths.slice(1)]);
    try {
      await api.put(`/api/paths/${path.id}`, { path_order: order });
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'The path order could not be saved.');
      await loadPaths();
    }
  };

  const move = (index: number, dir: -1 | 1) => {
    if (!path) return;
    const order = [...path.path_order];
    const target = index + dir;
    if (target < 0 || target >= order.length) return;
    [order[index], order[target]] = [order[target], order[index]];
    saveOrder(order);
  };

  const removeNode = (id: string) => {
    if (!path) return;
    saveOrder(path.path_order.filter((x) => x !== id));
  };

  const deletePath = async () => {
    if (!path) return;
    setBusy(true);
    setActionError(null);
    try {
      await api.delete(`/api/paths/${path.id}`);
      setPaths([]);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'The learning path could not be deleted.');
    } finally {
      setBusy(false);
    }
  };

  const nodeStatus = (id: string): { label: string; color: string } => {
    if (!completed.has(id)) return { label: 'Not started', color: theme.muted };
    if (verifiedById.get(id) === 'ai_reviewed') return { label: 'AI reviewed', color: 'var(--green)' };
    if (verifiedById.get(id) === 'self_reported') return { label: 'Self-reported', color: theme.muted };
    return { label: 'Unverified history', color: 'var(--warning)' };
  };

  return (
    <div className="mx-auto max-w-3xl py-8 px-4 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="flex items-center gap-3 text-3xl font-bold" style={{ color: theme.heading }}>
          <Route className="h-8 w-8" style={{ color: theme.accentText }} />
          Learning Path
        </h1>
        <p className="mt-2" style={{ color: theme.muted }}>
          An ordered route through the catalog. Save your progress and add feedback as you learn.
        </p>
      </div>

      {actionError && <StatusMessage tone="error" message={actionError} />}
      {loading ? (
        <div className="mission-loading" role="status" aria-label="Loading learning path"><span /><span /><span /></div>
      ) : loadError ? (
        <StatusMessage
          tone="error"
          message="Learning path could not be loaded."
          action={<button type="button" className="reference-outline" onClick={() => void loadPaths()}>Retry</button>}
        />
      ) : !path ? (
        <div className="reference-panel p-6">
          <h2 className="text-lg font-bold" style={{ color: theme.heading }}>Start a path</h2>
          <p className="mt-1 mb-4 text-sm" style={{ color: theme.muted }}>
            Pick a domain — the path is seeded from approved resources, easiest first. You can reorder or drop steps after.
          </p>
          <label htmlFor="path-domain" className="mb-2 block text-xs font-mono uppercase tracking-wide" style={{ color: theme.muted }}>Domain</label>
          <input
            id="path-domain"
            list="path-domains"
            value={newDomain}
            onChange={(e) => setNewDomain(e.target.value)}
            placeholder="e.g. web, dsa, systems"
            className="reference-input mb-3"
            style={{ background: theme.inputBg, border: `1px solid ${theme.inputBorder}`, color: theme.heading }}
          />
          <datalist id="path-domains">
            {domains.map((d) => <option key={d} value={d} />)}
          </datalist>
          <label htmlFor="path-goal" className="mb-2 block text-xs font-mono uppercase tracking-wide" style={{ color: theme.muted }}>Goal (optional)</label>
          <input
            id="path-goal"
            value={newGoal}
            onChange={(e) => setNewGoal(e.target.value)}
            placeholder="e.g. be job-ready for backend roles"
            className="reference-input mb-4"
            style={{ background: theme.inputBg, border: `1px solid ${theme.inputBorder}`, color: theme.heading }}
          />
          <button
            onClick={createPath}
            disabled={busy || !newDomain.trim()}
            className="reference-primary disabled:opacity-50"
          >
            {busy ? 'Creating…' : 'Create path'}
          </button>
        </div>
      ) : (
        <>
          <div className="reference-panel mb-6 flex flex-wrap items-start justify-between gap-3 p-4">
            <div>
              <div className="text-lg font-bold" style={{ color: theme.heading }}>{path.domain}</div>
              {path.goal && <div className="text-sm" style={{ color: theme.muted }}>{path.goal}</div>}
              <div className="mt-1 text-xs font-mono" style={{ color: theme.accentText }}>
                {doneCount} / {nodes.length} verified
              </div>
            </div>
            <button
              onClick={deletePath}
              disabled={busy}
              className="reference-outline inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
              style={{ borderColor: theme.cardBorder, color: theme.muted }}
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete path
            </button>
          </div>

          {nodes.length === 0 ? (
            <div className="reference-panel py-12 text-center font-mono text-sm" style={{ color: theme.muted }}>
              No steps. The seeded resources may not be in the loaded catalog.
            </div>
          ) : (
            <ol className="flex flex-col gap-2">
              {nodes.map((node, i) => {
                const st = nodeStatus(node.id);
                const isUpNext = i === upNextIndex;
                return (
                  <li
                    key={node.id}
                    className="reference-panel p-4"
                    style={{ background: theme.cardBg, borderColor: isUpNext ? theme.accentBorderStrong : theme.cardBorder }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs" style={{ color: theme.muted }}>{i + 1}</span>
                          {isUpNext && (
                            <span className="px-2 py-0.5 text-[10px] font-bold uppercase" style={{ background: theme.accentSoftBg, color: theme.accentText }}>
                              Up next
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 font-bold" style={{ color: theme.heading }}>{node.title}</div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 text-xs" style={{ color: theme.muted }}>
                          <span className="uppercase tracking-wide">{node.depth}</span>
                          <span style={{ color: st.color }}>{st.label}</span>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${node.title} up`} className="p-1 disabled:opacity-30" style={{ color: theme.muted }}>
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button onClick={() => move(i, 1)} disabled={i === nodes.length - 1} aria-label={`Move ${node.title} down`} className="p-1 disabled:opacity-30" style={{ color: theme.muted }}>
                          <ArrowDown className="h-4 w-4" />
                        </button>
                        <button onClick={() => removeNode(node.id)} aria-label={`Remove ${node.title} from path`} className="p-1" style={{ color: theme.muted }}>
                          <X className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setActiveResource(node)}
                          className="reference-outline ml-1 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
                          style={{ background: theme.bgBase, borderColor: theme.accentBorder, color: theme.accentText }}
                        >
                          <Play className="h-3.5 w-3.5" /> {completed.has(node.id) ? 'Redo' : 'Start'}
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </>
      )}

      <AnimatePresence>
        {activeResource && (
          <SessionManager
            resource={activeResource}
            user={user}
            onClose={() => setActiveResource(null)}
            onVerified={refresh}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
