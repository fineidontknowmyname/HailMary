import { requestAuth } from '../auth/authFlow';
import { Link } from 'react-router-dom';
import { useState, useEffect, useMemo } from 'react';
import {
  Plus, Search, FolderOpen, AlertCircle, Loader2, Pencil, Trash2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ApiError, api } from '../lib/api';
import { useAuth } from '../auth/useAuth';
import type { HailMaryProject, ProjectStatus } from '../types/project';
import { ProjectModal } from '../components/ProjectModal';
import { staggerContainer, staggerItem } from '../lib/motion';
import { useAppTheme } from '../lib/ThemeProvider';
import type { AppTheme } from '../lib/theme';

import { ConfirmationDialog } from '../components/ui/ConfirmationDialog';
import { ApiErrorMessage } from '../components/ui/ApiErrorMessage';

type FilterTab = 'All' | ProjectStatus;
const FILTER_TABS: FilterTab[] = ['All', 'Ongoing', 'Finished', 'Not Started'];

function statusConfig(status: ProjectStatus, theme: AppTheme) {
  if (status === 'Ongoing') {
    return {
      border: theme.accentBorderStrong,
      accentBar: theme.accentText,
      dot: theme.accentText,
      badgeBg: theme.accentSoftBg,
      badgeText: theme.accentText,
      badgeBorder: theme.accentBorder,
      pulse: true,
    };
  }
  if (status === 'Finished') {
    return {
      border: 'var(--green)',
      accentBar: 'var(--green)',
      dot: 'var(--green)',
      badgeBg: 'color-mix(in srgb, var(--green) 10%, transparent)',
      badgeText: 'var(--green)',
      badgeBorder: 'color-mix(in srgb, var(--green) 30%, transparent)',
      pulse: false,
    };
  }
  return {
    border: theme.cardBorder,
    accentBar: theme.cardBorder,
    dot: theme.dim,
    badgeBg: theme.cardBg,
    badgeText: theme.muted,
    badgeBorder: theme.cardBorder,
    pulse: false,
  };
}

function ProjectCard({
  project,
  onEdit,
  onDelete,
  onCheck,
  theme,
}: {
  project: HailMaryProject;
  onEdit: () => void;
  onDelete: () => void;
  onCheck: () => void;
  theme: AppTheme;
}) {
  const cfg = statusConfig(project.status, theme);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<unknown>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  async function handleDelete() {
    if (deleting || (deleteError instanceof ApiError && deleteError.outcomeUnknown)) return;
    setDeleteError(null);
    setDeleting(true);
    try {
      await api.delete(`/api/projects/${project.id}`);
      onDelete();
    } catch (err) {
      setDeleteError(err);
      setDeleting(false);
    }
  }

  return (
    <article
      className="reference-panel relative flex flex-col transition-colors group overflow-hidden"
      style={{ borderColor: cfg.border }}
    >
      <div className="absolute top-0 left-0 right-0 h-px" style={{ background: cfg.accentBar }} />

      <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3">
        <div className="flex-1 min-w-0">
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[10px] font-mono font-semibold border mb-3"
            style={{ background: cfg.badgeBg, color: cfg.badgeText, borderColor: cfg.badgeBorder }}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${cfg.pulse ? 'animate-pulse' : ''}`} style={{ background: cfg.dot }} />
            {project.status}
          </span>
          <h3 className="text-base font-bold leading-tight line-clamp-2" style={{ color: theme.heading }}>
            {project.title}
          </h3>
        </div>

        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity flex-shrink-0 mt-1">
          <button
            onClick={onEdit}
            aria-label={`Edit ${project.title}`}
            className="p-1.5 transition-colors"
            style={{ color: theme.muted }}
            title="Edit project"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => { setDeleteError(null); setConfirmOpen(true); }}
            disabled={deleting}
            aria-label={`Delete ${project.title}`}
            className="p-1.5 hover:text-red-400 transition-colors disabled:opacity-50"
            style={{ color: theme.muted }}
            title="Delete project"
          >
            {deleting
              ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
              : <Trash2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
      {deleteError != null && !confirmOpen && <div className="px-5 pb-3"><ApiErrorMessage error={deleteError} onCheck={onCheck} /></div>}
      {confirmOpen && <ConfirmationDialog title={`Delete "${project.title}"?`} description="This cannot be undone." busy={deleting} error={deleteError} onConfirm={handleDelete} onCancel={() => setConfirmOpen(false)} onCheck={() => { setConfirmOpen(false); onCheck(); }} />}

      {project.raw_notes && (
        <p className="px-5 pb-3 text-xs line-clamp-2 leading-relaxed font-mono" style={{ color: theme.muted }}>
          {project.raw_notes}
        </p>
      )}

      {(project.tech_stack || []).length > 0 && (
        <div className="px-5 pb-3 flex flex-wrap gap-1.5">
          {(project.tech_stack || []).slice(0, 5).map((tech) => (
            <span
              key={tech}
              className="px-2 py-0.5 text-[10px] font-mono font-medium border"
              style={{ background: theme.bgBase, borderColor: theme.cardBorder, color: theme.accentText }}
            >
              {tech}
            </span>
          ))}
          {(project.tech_stack || []).length > 5 && (
            <span className="px-2 py-0.5 text-[10px] font-mono border" style={{ color: theme.dim, borderColor: theme.cardBorder }}>
              +{(project.tech_stack || []).length - 5}
            </span>
          )}
        </div>
      )}

      {project.metrics && (
        <div className="px-5 pb-3">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-mono px-2.5 py-1 border" style={{ color: 'var(--warning)', background: 'color-mix(in srgb, var(--warning) 6%, transparent)', borderColor: 'color-mix(in srgb, var(--warning) 15%, transparent)' }}>
            📈 {project.metrics}
          </span>
        </div>
      )}

      {(project.github_url || project.live_url) && (
        <div className="px-5 pb-3 flex items-center gap-3">
          {project.github_url && (
            <a
              href={project.github_url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="flex items-center gap-1 text-[10px] font-mono transition-colors"
              style={{ color: theme.muted }}
            >
              Source
            </a>
          )}
          {project.live_url && (
            <a
              href={project.live_url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="flex items-center gap-1 text-[10px] font-mono transition-colors"
              style={{ color: theme.muted }}
            >
              Live
            </a>
          )}
        </div>
      )}

      <div className="mt-auto px-5 py-3 flex items-center gap-3 border-t" style={{ borderColor: theme.cardBorder }}>
        <div
          className="flex items-center gap-1.5 text-[10px] font-mono px-2 py-1 border transition-colors"
          style={project.sync_to_resume
            ? { background: theme.accentSoftBg, color: theme.accentText, borderColor: theme.accentBorder }
            : { color: theme.dim, borderColor: theme.cardBorder }}
        >
          Resume
        </div>
        <div
          className="flex items-center gap-1.5 text-[10px] font-mono px-2 py-1 border transition-colors"
          style={project.sync_to_portfolio
            ? { background: 'color-mix(in srgb, var(--green) 8%, transparent)', color: 'var(--green)', borderColor: 'color-mix(in srgb, var(--green) 25%, transparent)' }
            : { color: theme.dim, borderColor: theme.cardBorder }}
        >
          Portfolio
        </div>

        <span className="ml-auto text-[9px] font-mono" style={{ color: theme.dim }}>
          {new Date(project.created_at).toLocaleDateString('en-US', {
            month: 'short', day: 'numeric', year: '2-digit',
          })}
        </span>
      </div>
    </article>
  );
}

function EmptyState({ filtered, onNew, theme }: { filtered: boolean; onNew: () => void; theme: AppTheme }) {
  return (
    <div className="col-span-full flex flex-col items-center justify-center py-24 text-center">
      <div
        className="h-20 w-20 flex items-center justify-center mb-6 border"
        style={{ background: theme.accentSoftBg, borderColor: theme.accentBorder }}
      >
        <FolderOpen className="h-9 w-9" style={{ color: theme.accentText, opacity: 0.6 }} />
      </div>
      <h3 className="text-lg font-bold mb-2" style={{ color: theme.heading }}>
        {filtered ? 'No projects match this filter' : 'No projects yet'}
      </h3>
      <p className="text-sm font-mono mb-6 max-w-xs" style={{ color: theme.muted }}>
        {filtered
          ? 'Try switching to "All" or changing your search query.'
          : 'Every great career starts with a single project. Start capturing yours.'}
      </p>
      {!filtered && (
        <button
          onClick={onNew}
          className="reference-primary flex items-center gap-2 px-6 py-3 text-sm font-bold"
        >
          <Plus className="h-4 w-4" />
          Add Your First Project
        </button>
      )}
    </div>
  );
}

export default function IncubatorPage() {
  const { theme } = useAppTheme();
  const { user, isLoggedIn } = useAuth();

  const [projects,  setProjects]  = useState<HailMaryProject[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);

  const [activeFilter, setActiveFilter] = useState<FilterTab>('All');
  const [searchQuery,  setSearchQuery]  = useState('');
  const [modalOpen,    setModalOpen]    = useState(false);
  const [editTarget,   setEditTarget]   = useState<HailMaryProject | null>(null);

  useEffect(() => {
    if (!isLoggedIn || !user) {
      setProjects([]); setLoading(false);
      return;
    }
    const request = new AbortController();
    async function fetchProjects() {
      setLoading(true);
      setFetchError(null);
      try {
        const data = await api.get<HailMaryProject[]>('/api/projects', { signal: request.signal });
        if (!request.signal.aborted) setProjects(data ?? []);
      } catch (err) {
        if (!request.signal.aborted) setFetchError(err instanceof Error ? err.message : 'Failed to load projects.');
      } finally {
        if (!request.signal.aborted) setLoading(false);
      }
    }
    fetchProjects();
    return () => request.abort();
  }, [user, isLoggedIn, loadAttempt]);

  const visibleProjects = useMemo(() => {
    let list = projects || [];
    if (activeFilter !== 'All') {
      list = list.filter((p) => p.status === activeFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (p) =>
          p.title?.toLowerCase().includes(q) ||
          p.raw_notes?.toLowerCase().includes(q) ||
          (p.tech_stack || []).some((t) => t.toLowerCase().includes(q))
      );
    }
    return list;
  }, [projects, activeFilter, searchQuery]);

  function openNew() {
    setEditTarget(null);
    setModalOpen(true);
  }

  function openEdit(project: HailMaryProject) {
    setEditTarget(project);
    setModalOpen(true);
  }

  function handleSaved(saved: HailMaryProject) {
    setProjects((prev) => {
      const existing = prev.findIndex((p) => p.id === saved.id);
      if (existing >= 0) {
        const next = [...prev];
        next[existing] = saved;
        return next;
      }
      return [saved, ...prev];
    });
    setModalOpen(false);
    setEditTarget(null);
  }

  function handleDeleted(id: string) {
    setProjects((prev) => prev.filter((p) => p.id !== id));
  }

  if (!isLoggedIn) {
    return (
      <div className="min-h-full flex flex-col items-center justify-center text-center px-4" style={{ background: theme.bgBase }}>
        <div
          className="h-20 w-20 flex items-center justify-center mb-6 border"
          style={{ background: theme.accentSoftBg, borderColor: theme.accentBorder }}
        >
          <FolderOpen className="h-9 w-9" style={{ color: theme.accentText, opacity: 0.6 }} />
        </div>
        <h1 className="text-2xl font-bold mb-3" style={{ color: theme.heading }}>Project Incubator</h1>
        <p className="text-sm font-mono mb-6 max-w-sm" style={{ color: theme.muted }}>
          Sign in to track your projects, log metrics, and feed your resume engine.
        </p>
        <button
          onClick={() => requestAuth()}
          className="reference-primary flex items-center gap-2 px-6 py-3 text-sm font-bold"
        >
          Sign in →
        </button>
      </div>
    );
  }

  const counts: Record<FilterTab, number> = {
    All:           (projects || []).length,
    Ongoing:       (projects || []).filter((p) => p.status === 'Ongoing').length,
    Finished:      (projects || []).filter((p) => p.status === 'Finished').length,
    'Not Started': (projects || []).filter((p) => p.status === 'Not Started').length,
  };

  return (
    <div className="min-h-full" style={{ color: theme.heading }}><p className="reference-panel p-4"><Link to="/learn/connections">Course project briefs, private artifacts and human review</Link>. Finished is a workflow state, not a grade or employment claim.</p>

      <div className="mb-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-mono mb-1 tracking-widest uppercase" style={{ color: theme.accentText }}>
              Build → Project Incubator
            </p>
            <h1 className="text-2xl font-black" style={{ color: theme.heading }}>
              Your Projects
            </h1>
            <p className="text-sm font-mono mt-1" style={{ color: theme.muted }}>
              {(projects || []).length} project{(projects || []).length !== 1 ? 's' : ''} tracked
              {(projects || []).filter((p) => p.sync_to_resume).length > 0 &&
                ` · ${(projects || []).filter((p) => p.sync_to_resume).length} synced to resume`}
            </p>
          </div>
          <button
            onClick={openNew}
            className="reference-primary flex items-center gap-2 px-5 py-2.5 text-sm font-bold flex-shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">New Project</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-7">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4" style={{ color: theme.dim }} />
          <label htmlFor="project-search" className="sr-only">Search projects</label>
          <input
          id="project-search"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title, notes, or tech stack…"
            className="reference-input w-full pl-10 pr-4 py-2.5 text-sm"
            style={{ background: theme.inputBg, border: `1px solid ${theme.inputBorder}`, color: theme.heading }}
          />
        </div>

        <div className="flex gap-1 flex-shrink-0">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveFilter(tab)}
              aria-pressed={activeFilter === tab}
              className="reference-chip relative px-3 py-1.5 text-xs font-mono font-semibold transition-colors"
              style={activeFilter === tab
                ? { background: theme.bgBase, color: theme.accentText }
                : { color: theme.muted }}
            >
              {tab === 'Not Started' ? 'Idle' : tab}
              {counts[tab] > 0 && (
                <span
                  className="ml-1.5 inline-flex items-center justify-center h-4 min-w-4 px-1 text-[9px] font-bold"
                  style={activeFilter === tab
                    ? { background: theme.accentSoftBg, color: theme.accentText }
                    : { background: theme.cardBorder, color: theme.muted }}
                >
                  {counts[tab]}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div role="status" className="flex flex-col items-center justify-center py-32 gap-4">
          <Loader2 className="h-8 w-8 animate-spin" style={{ color: theme.accentText }} />
          <p className="text-sm font-mono" style={{ color: theme.muted }}>Loading projects…</p>
        </div>
      ) : fetchError ? (
        <div role="alert" className="flex flex-col items-center justify-center py-24 gap-3 text-center">
          <AlertCircle className="h-8 w-8 text-red-400" />
          <p className="text-sm font-mono text-red-400">{fetchError}</p>
          <button
            onClick={() => setLoadAttempt((attempt) => attempt + 1)}
            className="reference-secondary text-xs font-mono"
            style={{ color: theme.muted }}
          >
            Retry
          </button>
        </div>
      ) : (
        <AnimatePresence mode="popLayout">
          {visibleProjects.length === 0 ? (
            <EmptyState
              filtered={activeFilter !== 'All' || searchQuery.trim() !== ''}
              onNew={openNew}
              theme={theme}
            />
          ) : (
            <motion.div
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
              variants={staggerContainer}
              initial="initial"
              animate="animate"
            >
              <AnimatePresence>
                {visibleProjects.map((project) => (
                  <motion.div
                    key={project.id}
                    variants={staggerItem}
                    exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.18 } }}
                    layout
                  >
                    <ProjectCard
                      project={project}
                      onEdit={() => openEdit(project)}
                      onDelete={() => handleDeleted(project.id)}
                      onCheck={() => setLoadAttempt(value => value + 1)}
                      theme={theme}
                    />
                  </motion.div>
                ))}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>

      )}

      <AnimatePresence>
        {modalOpen && (
          <ProjectModal
            project={editTarget}
            onClose={() => { setModalOpen(false); setEditTarget(null); }}
            onSaved={handleSaved}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
