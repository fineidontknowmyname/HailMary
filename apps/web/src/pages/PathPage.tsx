import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Route, ArrowUp, ArrowDown, X, Play, Trash2 } from 'lucide-react';
import type { Intel, LearningPath } from '@hailmary/types';
import { evidenceLabel } from '../lib/learningEvidence';
import { api } from '../lib/api';
import { useAuth } from '../auth/useAuth';
import { useProgress } from '../hooks/useProgress';
import { useBoundStore } from '../store/useBoundStore';
import { useAppTheme } from '../lib/ThemeProvider';
import SessionManager from '../components/SessionManager';
import { StatusMessage } from '../components/ui/StatusMessage';
import { ProgrammePaths } from '../components/ProgrammePaths';
import { CareerLearningGoals } from '../components/CareerLearningGoals';

export default function PathPage() {
  const { user } = useAuth();
  return <PathWorkspace key={user?.id ?? 'guest'} />;
}

function PathWorkspace() {
  const { theme } = useAppTheme();
  const { user } = useAuth();
  const { completed, entries, refresh, loading: progressLoading, error: progressError } = useProgress();
  const { intel, fetchIntel, error: catalogError, isLoading: catalogLoading } = useBoundStore();

  const owner = useRef(user?.id);
  owner.current = user?.id;
  const editing = useRef(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [pendingOrder, setPendingOrder] = useState<{ pathId: string; order: string[] } | null>(null);
  const [proposalReviewed, setProposalReviewed] = useState(false);
  const [replacement, setReplacement] = useState('');
  const [paths, setPaths] = useState<LearningPath[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [activeResource, setActiveResource] = useState<Intel | null>(null);
  const [newDomain, setNewDomain] = useState('');
  const [newGoal, setNewGoal] = useState('');

  const loadPaths = useCallback(async () => {
    const requestedOwner = user?.id;
    setLoading(true);
    setLoadError(null);
    try {
      const rows = await api.get<LearningPath[]>('/api/paths');
      if (owner.current !== requestedOwner) return;
      setPaths(rows);
    } catch (error) {
      if (owner.current !== requestedOwner) return;
      setLoadError(error instanceof Error ? error.message : 'Learning paths could not be loaded.');
    } finally {
      if (owner.current === requestedOwner) setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    setPaths([]); setSelectedId(null); setPendingOrder(null); setCreating(false);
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

  const path = paths.find(p => p.id === selectedId) ?? paths[0] ?? null;

  const nodes = useMemo(() => {
    if (!path) return [];
    return path.path_order.map(id => ({ id, resource: intelById.get(id) }));
  }, [path, intelById]);

  const upNextIndex = nodes.findIndex(n => n.resource && !completed.has(n.id));
  const doneCount = nodes.filter(n => completed.has(n.id)).length;


  const createPath = async () => {
    if (!newDomain.trim() || editing.current) return;
    editing.current = true;
    const requestedOwner = owner.current;
    setBusy(true);
    setActionError(null);
    try {
      const created = await api.post<LearningPath>('/api/paths', { domain: newDomain.trim(), goal: newGoal.trim() || undefined });
      if (owner.current !== requestedOwner) return;
      setSelectedId(created.id); setCreating(false);
      setNewDomain('');
      setNewGoal('');
      await loadPaths();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'The learning path could not be created.');
    } finally {
      editing.current = false;
      setBusy(false);
    }
  };

  const saveOrder = async (order: string[]) => {
    if (!path || editing.current) return;
    editing.current = true; setBusy(true); setActionError(null);
    const requestedOwner = owner.current;
    try {
      const saved = await api.put<LearningPath>(`/api/paths/${path.id}`, { path_order: order, revision: path.revision });
      if (owner.current !== requestedOwner) return;
      setPaths(current => current.map(p => p.id === saved.id ? saved : p));
      setPendingOrder(null);
      setReplacement('');
    } catch (error) {
      if (owner.current !== requestedOwner) return;
      setProposalReviewed(false);
      setPendingOrder({ pathId: path.id, order });
      setActionError((error instanceof Error ? error.message : 'Saving failed.') + ' Your proposed order is retained. Reload saved paths, compare, then retry explicitly.');
    } finally { editing.current = false; setBusy(false); }
  };

  const move = (id: string, dir: -1 | 1) => {
    if (!path) return;
    const order = [...path.path_order];
    const index = order.indexOf(id), target = index + dir;
    if (index < 0 || target < 0 || target >= order.length) return;
    [order[index], order[target]] = [order[target], order[index]];
    void saveOrder(order);
  };

  const removeNode = (id: string) => {
    if (path) void saveOrder(path.path_order.filter(x => x !== id));
  };

  const deletePath = async () => {
    if (!path || editing.current) return;
    editing.current = true; setBusy(true); setActionError(null);
    const requestedOwner = owner.current;
    try {
      await api.delete(`/api/paths/${path.id}?revision=${path.revision}`);
      if (owner.current !== requestedOwner) return;
      setPaths(current => current.filter(p => p.id !== path.id));
      setPendingOrder(null); setSelectedId(null);
    } catch (error) {
      if (owner.current === requestedOwner) setActionError(error instanceof Error ? error.message : 'Deletion failed.');
    } finally { editing.current = false; setBusy(false); }
  };

  const markStudied = async (id: string, undo: boolean) => {
    if (editing.current) return;
    editing.current = true; setBusy(true); setActionError(null);
    const requestedOwner = owner.current;
    try {
      if (undo) await api.delete(`/api/progress/${id}`);
      else await api.post('/api/progress', { intelId: id });
      if (owner.current === requestedOwner) await refresh();
    } catch (error) {
      if (owner.current === requestedOwner) setActionError(error instanceof Error ? error.message : 'Completion could not be saved.');
    } finally { editing.current = false; setBusy(false); }
  };

  const nodeStatus = (id: string): { label: string; color: string } => {
    if (progressLoading || progressError) return { label: progressError ? 'Progress unavailable' : 'Loading progress', color: theme.muted };
    if (!completed.has(id)) return { label: 'Not started', color: theme.muted };
    return { label: evidenceLabel(verifiedById.get(id)), color: theme.muted };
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

      {progressError && <StatusMessage tone="error" message={progressError} />}
      <ProgrammePaths />
      <CareerLearningGoals />
      {catalogError != null && <StatusMessage tone="error" message="Resource details could not be loaded. Path steps are retained." action={<button className="reference-outline p-2" onClick={() => void fetchIntel()}>Retry catalog</button>} />}
      {paths.length > 0 && <div className="reference-panel p-4 mb-4">
        <label htmlFor="saved-path">Saved path</label>
        <select id="saved-path" className="reference-input my-2" value={path?.id ?? ''} disabled={busy} onChange={e => { setSelectedId(e.target.value); setCreating(false); }}>
          {paths.map(p => <option key={p.id} value={p.id}>{p.domain}{p.goal ? ` — ${p.goal}` : ''}</option>)}
        </select>
        <button className="reference-outline p-2" disabled={busy} onClick={() => setCreating(v => !v)}>{creating ? 'Cancel new path' : 'Create another path'}</button>
      </div>}
      {pendingOrder && <div className="reference-panel p-4 mb-4" role="status">
        <p>Proposed order: {pendingOrder.order.map(id => intelById.get(id)?.title ?? `Unavailable (${id})`).join(' → ') || 'Empty path'}</p>
        <button disabled={busy} className="reference-outline p-2" onClick={() => { void loadPaths().then(() => setProposalReviewed(true)); }}>Reload saved paths</button>
        <button disabled={busy || loading || Boolean(loadError) || !proposalReviewed || path?.id !== pendingOrder.pathId} className="reference-outline p-2" onClick={() => void saveOrder(pendingOrder.order)}>Apply proposal to current revision</button>
        <button disabled={busy} className="reference-outline p-2" onClick={() => setPendingOrder(null)}>Discard proposal</button>
      </div>}
      {actionError && <StatusMessage tone="error" message={actionError} />}
      {loading ? (
        <div className="mission-loading" role="status" aria-label="Loading learning path"><span /><span /><span /></div>
      ) : loadError ? (
        <StatusMessage
          tone="error"
          message={loadError}
          action={<button type="button" className="reference-outline" onClick={() => void loadPaths()}>Retry</button>}
        />
      ) : !path || creating ? (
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
                {progressLoading ? 'Loading saved completions…' : progressError ? 'Completion totals unavailable' : `${doneCount} / ${nodes.length} saved completions — not a competency score`}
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
              No steps in this path. Choose another domain or create a new path.
            </div>
          ) : (
            <ol className="flex flex-col gap-2">
              {nodes.map(({ id, resource: node }, i) => {
                const title = node?.title ?? `${catalogLoading || catalogError ? 'Resource details unavailable' : 'Unavailable resource'} (${id})`;
                const st = nodeStatus(id);
                const isUpNext = !progressLoading && !progressError && i === upNextIndex;
                return (
                  <li
                    key={id}
                    className="reference-panel p-4"
                    style={{ background: theme.cardBg, borderColor: isUpNext ? theme.accentBorderStrong : theme.cardBorder }}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 break-words">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs" style={{ color: theme.muted }}>{i + 1}</span>
                          {isUpNext && (
                            <span className="px-2 py-0.5 text-[10px] font-bold uppercase" style={{ background: theme.accentSoftBg, color: theme.accentText }}>
                              Up next
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 font-bold" style={{ color: theme.heading }}>{title}</div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 text-xs" style={{ color: theme.muted }}>
                          <span className="uppercase tracking-wide">{node?.depth ?? 'Unavailable — retained in this path'}</span>
                          <span style={{ color: st.color }}>{st.label}</span>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button onClick={() => move(id, -1)} disabled={busy || i === 0} aria-label={`Move ${title} up`} className="p-1 disabled:opacity-30" style={{ color: theme.muted }}>
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button onClick={() => move(id, 1)} disabled={busy || i === nodes.length - 1} aria-label={`Move ${title} down`} className="p-1 disabled:opacity-30" style={{ color: theme.muted }}>
                          <ArrowDown className="h-4 w-4" />
                        </button>
                        <button onClick={() => removeNode(id)} disabled={busy} aria-label={`Remove ${title} from path`} className="p-1" style={{ color: theme.muted }}>
                          <X className="h-4 w-4" /> Skip
                        </button>
                        <button
                          disabled={!node || busy}
                          onClick={() => node && setActiveResource(node)}
                          className="reference-outline ml-1 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
                          style={{ background: theme.bgBase, borderColor: theme.accentBorder, color: theme.accentText }}
                        >
                          <Play className="h-3.5 w-3.5" /> {completed.has(id) ? 'Redo' : 'Start'}
                        </button>
                      </div>
                    </div>
                    {!node && <div className="mt-3">
                      <label htmlFor={`replace-${id}`}>Replace unavailable step</label>
                      <select id={`replace-${id}`} className="reference-input" value={replacement} disabled={busy} onChange={e => setReplacement(e.target.value)}>
                        <option value="">Choose an available resource</option>
                        {intel.filter(r => !path.path_order.includes(r.id)).map(r => <option key={r.id} value={r.id}>{r.title}</option>)}
                      </select>
                      <button disabled={busy || !replacement || path.path_order.includes(replacement)} className="reference-outline p-2" onClick={() => void saveOrder(path.path_order.map(step => step === id ? replacement : step))}>Replace step</button>
                    </div>}
                    {(node || verifiedById.get(id) === 'self_reported') && (!completed.has(id) || verifiedById.get(id) === 'self_reported') && <button disabled={busy || progressLoading || Boolean(progressError)} className="reference-outline p-2 mt-3" onClick={() => void markStudied(id, completed.has(id))}>{completed.has(id) ? 'Undo self-report' : 'Mark studied (self-reported)'}</button>}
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
