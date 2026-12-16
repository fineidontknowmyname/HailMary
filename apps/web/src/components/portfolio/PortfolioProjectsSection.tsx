import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  ExternalLink,
  EyeOff,
  Loader2,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  PortfolioEvidenceOption,
  PortfolioProjectOption,
  PortfolioProjectSelection,
  PortfolioRemoval,
} from '@hailmary/types/src/portfolio';
import { ConfirmationDialog } from '../ui/ConfirmationDialog';

export interface PortfolioProjectsSectionProps {
  selections: PortfolioProjectSelection[];
  projectOptions: PortfolioProjectOption[];
  evidenceKeys: string[];
  evidenceOptions: PortfolioEvidenceOption[];
  isLive: boolean;
  liveProjectIds?: string[];
  liveEvidenceKeys?: string[];
  fieldErrors: Record<string, string>;
  allowProjectBusyId?: string | null;
  removingLiveTargetKey?: string | null;
  disabled?: boolean;
  editProjectHref?: (projectId: string) => string;
  onChangeSelections: (next: PortfolioProjectSelection[]) => void;
  onChangeEvidenceKeys: (next: string[]) => void;
  onAllowProject: (projectId: string) => void | Promise<void>;
  onRemoveFromLive: (target: PortfolioRemoval) => void | Promise<void>;
}

export function PortfolioProjectsSection({
  selections,
  projectOptions,
  evidenceKeys,
  evidenceOptions,
  isLive,
  liveProjectIds,
  liveEvidenceKeys,
  fieldErrors,
  allowProjectBusyId = null,
  removingLiveTargetKey = null,
  disabled = false,
  editProjectHref = () => '/incubator',
  onChangeSelections,
  onChangeEvidenceKeys,
  onAllowProject,
  onRemoveFromLive,
}: PortfolioProjectsSectionProps) {
  const [announcement, setAnnouncement] = useState('');
  const [pendingRemoval, setPendingRemoval] = useState<{
    target: PortfolioRemoval;
    title: string;
    description: string;
  } | null>(null);

  const optionMap = new Map(projectOptions.map((option) => [option.id, option]));
  const selectedIds = new Set(selections.map((s) => s.projectId));

  const includedRows = selections
    .map((selection) => ({
      selection,
      option: optionMap.get(selection.projectId) ?? null,
    }))
    .filter((row): row is { selection: PortfolioProjectSelection; option: PortfolioProjectOption } => Boolean(row.option));

  const availableOptions = projectOptions.filter((option) => !selectedIds.has(option.id));
  const selectedEvidenceSet = new Set(evidenceKeys);

  function moveProject(index: number, delta: -1 | 1) {
    const targetIndex = index + delta;
    if (targetIndex < 0 || targetIndex >= selections.length) return;
    const next = [...selections];
    const [moved] = next.splice(index, 1);
    next.splice(targetIndex, 0, moved);
    onChangeSelections(next);
    const title = optionMap.get(moved.projectId)?.title ?? 'Project';
    setAnnouncement(`Moved ${title} to position ${targetIndex + 1} of ${next.length}.`);
  }

  function toggleFeatured(projectId: string) {
    onChangeSelections(
      selections.map((item) =>
        item.projectId === projectId ? { ...item, featured: !item.featured } : item,
      ),
    );
  }

  function excludeFromDraft(projectId: string) {
    onChangeSelections(selections.filter((item) => item.projectId !== projectId));
  }

  function includeInDraft(projectId: string) {
    if (selectedIds.has(projectId)) return;
    onChangeSelections([...selections, { projectId, featured: false }]);
  }

  function toggleEvidence(key: string) {
    if (selectedEvidenceSet.has(key)) {
      onChangeEvidenceKeys(evidenceKeys.filter((k) => k !== key));
    } else {
      onChangeEvidenceKeys([...evidenceKeys, key]);
    }
  }

  const evidenceIssueCount = Object.keys(fieldErrors).filter(
    (field) => field === 'evidenceKeys' || field.startsWith('evidenceKeys.'),
  ).length;

  return (
    <div className="space-y-6">
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {fieldErrors['projects'] && (
        <p role="alert" className="text-xs font-medium" style={{ color: 'var(--red)' }}>
          {fieldErrors['projects']}
        </p>
      )}

      {/* Included Projects (in backend / draft order) */}
      <section className="space-y-3" aria-label="Included projects">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold" style={{ color: 'var(--ink)' }}>
              Included in portfolio ({includedRows.length})
            </h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
              Shown in this exact order. Mark top projects as featured to highlight them.
            </p>
          </div>
          <Link
            to="/incubator"
            className="text-xs font-mono underline underline-offset-4 hover:opacity-80"
            style={{ color: 'var(--red)' }}
          >
            Edit project text in Incubator
          </Link>
        </div>

        {includedRows.length === 0 ? (
          <div
            className="border border-dashed p-5 text-sm"
            style={{ borderColor: 'var(--line)', color: 'var(--muted)', background: 'var(--surface2)' }}
          >
            No projects included in your draft yet. Add projects from your Incubator list below.
          </div>
        ) : (
          <ol className="space-y-3 list-none p-0 m-0">
            {includedRows.map(({ selection, option }, index) => {
              const issue = fieldErrors[`projects.${option.id}`];
              const allowing = allowProjectBusyId === option.id;
              const removingLive = removingLiveTargetKey === `project:${option.id}`;
              const canRemoveFromLive =
                isLive && (liveProjectIds === undefined || liveProjectIds.includes(option.id));

              return (
                <li
                  key={option.id}
                  className="border p-4 space-y-3"
                  style={{
                    borderColor: issue || !option.shareAllowed ? 'var(--warning)' : 'var(--line)',
                    background: 'var(--surface)',
                  }}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="text-xs font-mono px-1.5 py-0.5 border"
                          style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}
                        >
                          #{index + 1}
                        </span>
                        <h4 className="text-sm font-semibold break-words" style={{ color: 'var(--ink)' }}>
                          {option.title}
                        </h4>
                        <span
                          className="text-[11px] font-mono px-2 py-0.5"
                          style={{ background: 'var(--surface2)', color: 'var(--muted)' }}
                        >
                          {option.status}
                        </span>
                        {selection.featured && (
                          <span
                            className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5"
                            style={{ background: 'var(--ink)', color: 'var(--bg)' }}
                          >
                            <Sparkles className="h-3 w-3" aria-hidden="true" />
                            Featured
                          </span>
                        )}
                      </div>

                      {option.public_summary ? (
                        <p className="text-xs leading-relaxed break-words" style={{ color: 'var(--ink-2)' }}>
                          {option.public_summary}
                        </p>
                      ) : (
                        <p className="text-xs italic" style={{ color: 'var(--muted)' }}>
                          No public summary yet.
                        </p>
                      )}

                      {option.metrics && (
                        <p className="text-xs font-medium break-words" style={{ color: 'var(--muted)' }}>
                          Outcome: {option.metrics}
                        </p>
                      )}
                    </div>

                    {/* Accessible Reorder Controls */}
                    <div className="flex items-center gap-1.5 shrink-0" role="group" aria-label={`Reorder ${option.title}`}>
                      <button
                        type="button"
                        className="reference-outline p-2 disabled:opacity-40"
                        style={{ minHeight: 36, minWidth: 36 }}
                        disabled={disabled || index === 0}
                        aria-label={`Move ${option.title} up`}
                        onClick={() => moveProject(index, -1)}
                      >
                        <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="reference-outline p-2 disabled:opacity-40"
                        style={{ minHeight: 36, minWidth: 36 }}
                        disabled={disabled || index === includedRows.length - 1}
                        aria-label={`Move ${option.title} down`}
                        onClick={() => moveProject(index, 1)}
                      >
                        <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* Sharing permission gate */}
                  {!option.shareAllowed && (
                    <div
                      className="flex flex-wrap items-center justify-between gap-3 border p-3 text-xs"
                      style={{
                        borderColor: 'var(--warning)',
                        background: 'color-mix(in srgb, var(--warning) 10%, transparent)',
                      }}
                    >
                      <div className="flex items-start gap-2 min-w-0 flex-1" style={{ color: 'var(--ink)' }}>
                        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" style={{ color: 'var(--warning)' }} aria-hidden="true" />
                        <span>
                          <strong>Sharing permission needed.</strong> Allow Incubator sharing before this project can be published.
                        </span>
                      </div>
                      <button
                        type="button"
                        className="reference-primary px-3 py-2 text-xs shrink-0 inline-flex items-center gap-1.5"
                        style={{ minHeight: 36 }}
                        disabled={disabled || allowing}
                        onClick={() => void onAllowProject(option.id)}
                      >
                        {allowing ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            Allowing…
                          </>
                        ) : (
                          <>
                            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            Allow sharing
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {issue && (
                    <p role="alert" className="text-xs font-medium" style={{ color: 'var(--red)' }}>
                      {issue}
                    </p>
                  )}

                  {/* Row Actions */}
                  <div className="flex flex-wrap items-center gap-2 pt-1 border-t" style={{ borderColor: 'var(--line)' }}>
                    <button
                      type="button"
                      aria-pressed={selection.featured}
                      disabled={disabled}
                      onClick={() => toggleFeatured(option.id)}
                      className="reference-chip inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
                      style={{ minHeight: 36 }}
                    >
                      {selection.featured && <Check className="h-3 w-3" aria-hidden="true" />}
                      {selection.featured ? 'Featured' : 'Mark featured'}
                    </button>

                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => excludeFromDraft(option.id)}
                      className="reference-outline inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
                      style={{ minHeight: 36 }}
                    >
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      Remove from draft
                    </button>

                    <Link
                      to={editProjectHref(option.id)}
                      className="reference-outline !inline-flex items-center gap-1.5 px-3 py-1.5 text-xs no-underline"
                      style={{ minHeight: 36, color: 'var(--ink)' }}
                    >
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      Edit source
                    </Link>

                    {canRemoveFromLive && (
                      <button
                        type="button"
                        disabled={disabled || removingLive}
                        onClick={() =>
                          setPendingRemoval({
                            target: { kind: 'project', projectId: option.id },
                            title: `Remove "${option.title}" from live portfolio?`,
                            description:
                              'This immediately hides the project from your live public page and removes it from your draft. Your Incubator project is not deleted.',
                          })
                        }
                        className="reference-outline inline-flex items-center gap-1.5 px-3 py-1.5 text-xs ml-auto"
                        style={{ minHeight: 36, borderColor: 'var(--red)', color: 'var(--red)' }}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {removingLive ? 'Removing…' : 'Remove from live'}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {/* Available Incubator Projects (not in draft) */}
      {availableOptions.length > 0 && (
        <section className="space-y-3 pt-4 border-t" style={{ borderColor: 'var(--line)' }} aria-label="Available projects">
          <div>
            <h3 className="text-sm font-semibold" style={{ color: 'var(--ink)' }}>
              Available from Incubator ({availableOptions.length})
            </h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
              Not currently in your portfolio draft.
            </p>
          </div>

          <ul className="space-y-2.5 list-none p-0 m-0">
            {availableOptions.map((option) => {
              const allowing = allowProjectBusyId === option.id;
              return (
                <li
                  key={option.id}
                  className="border p-3.5 flex flex-wrap items-center justify-between gap-3"
                  style={{ borderColor: 'var(--line)', background: 'var(--surface2)' }}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium break-words" style={{ color: 'var(--ink)' }}>
                        {option.title}
                      </span>
                      <span className="text-[11px] font-mono" style={{ color: 'var(--muted)' }}>
                        {option.status}
                      </span>
                      {!option.shareAllowed && (
                        <span
                          className="text-[11px] font-mono px-1.5 py-0.5 border"
                          style={{ borderColor: 'var(--warning)', color: 'var(--warning)' }}
                        >
                          Needs sharing permission
                        </span>
                      )}
                    </div>
                    {option.public_summary && (
                      <p className="text-xs line-clamp-2 break-words" style={{ color: 'var(--muted)' }}>
                        {option.public_summary}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {!option.shareAllowed && (
                      <button
                        type="button"
                        className="reference-outline inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
                        style={{ minHeight: 36 }}
                        disabled={disabled || allowing}
                        onClick={() => void onAllowProject(option.id)}
                      >
                        {allowing ? 'Allowing…' : 'Allow sharing'}
                      </button>
                    )}
                    <button
                      type="button"
                      className="reference-outline inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
                      style={{ minHeight: 36 }}
                      disabled={disabled}
                      onClick={() => includeInDraft(option.id)}
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Include
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Reviewed Learning Evidence — Optional & Collapsed by Default */}
      <details
        className="learning-disclosure border px-4 py-2"
        style={{ borderColor: evidenceIssueCount > 0 ? 'var(--red)' : 'var(--line)', background: 'var(--surface)' }}
      >
        <summary className="flex items-center justify-between gap-2 text-sm font-semibold" style={{ color: 'var(--ink)' }}>
          <span>
            Reviewed learning evidence ({evidenceKeys.length} selected · Optional)
          </span>
          {evidenceIssueCount > 0 && (
            <span className="text-xs font-mono" style={{ color: 'var(--red)' }}>
              {evidenceIssueCount} {evidenceIssueCount === 1 ? 'issue' : 'issues'}
            </span>
          )}
        </summary>

        <div className="pt-2 pb-3 space-y-3">
          <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
            Optionally include verified learning or project review claims. Private notes, attempts, and reviewer identities are never shared.
          </p>

          {fieldErrors['evidenceKeys'] && (
            <p role="alert" className="text-xs font-medium" style={{ color: 'var(--red)' }}>
              {fieldErrors['evidenceKeys']}
            </p>
          )}

          {evidenceOptions.length === 0 ? (
            <p className="text-xs py-2" style={{ color: 'var(--muted)' }}>
              No reviewed evidence available yet.
            </p>
          ) : (
            <ul className="space-y-2.5 list-none p-0 m-0">
              {evidenceOptions.map((item) => {
                const checked = selectedEvidenceSet.has(item.key);
                const linkedProjectMissing = Boolean(item.projectId && !selectedIds.has(item.projectId));
                const issue = fieldErrors[`evidenceKeys.${item.key}`];
                const removingLive = removingLiveTargetKey === `evidence:${item.key}`;
                const canRemoveLive =
                  isLive &&
                  (liveEvidenceKeys === undefined ? checked : liveEvidenceKeys.includes(item.key));

                return (
                  <li
                    key={item.key}
                    className="border p-3 space-y-2"
                    style={{ borderColor: issue ? 'var(--red)' : 'var(--line)', background: 'var(--surface2)' }}
                  >
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={disabled || (!checked && (!item.eligible || linkedProjectMissing))}
                        onChange={() => toggleEvidence(item.key)}
                        className="mt-1 h-4 w-4 shrink-0"
                        style={{ accentColor: 'var(--red)' }}
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="text-xs font-semibold break-words" style={{ color: 'var(--ink)' }}>
                          {item.claim?.title ?? 'Previously selected evidence — unavailable'}
                        </div>
                        {item.claim && (
                          <div className="text-xs break-words" style={{ color: 'var(--muted)' }}>
                            {item.claim.detail} · {item.claim.version}
                          </div>
                        )}
                        {!item.eligible && (
                          <div className="text-xs" style={{ color: 'var(--warning)' }}>
                            Currently ineligible; remove from draft or restore eligibility before publishing.
                          </div>
                        )}
                        {item.eligible && linkedProjectMissing && (
                          <div className="text-xs" style={{ color: 'var(--warning)' }}>
                            Include the linked project in your portfolio draft to display this evidence.
                          </div>
                        )}
                      </div>
                    </label>

                    {issue && (
                      <p role="alert" className="text-xs font-medium" style={{ color: 'var(--red)' }}>
                        {issue}
                      </p>
                    )}

                    {canRemoveLive && (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={disabled || removingLive}
                          onClick={() =>
                            setPendingRemoval({
                              target: { kind: 'evidence', key: item.key },
                              title: 'Remove evidence from live portfolio?',
                              description:
                                'This immediately withdraws this reviewed evidence claim from your live public portfolio and draft.',
                            })
                          }
                          className="reference-outline px-2.5 py-1 text-xs"
                          style={{ minHeight: 32, borderColor: 'var(--red)', color: 'var(--red)' }}
                        >
                          {removingLive ? 'Removing…' : 'Remove from live'}
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </details>

      {pendingRemoval && (
        <ConfirmationDialog
          title={pendingRemoval.title}
          description={pendingRemoval.description}
          busy={Boolean(removingLiveTargetKey)}
          onConfirm={() => {
            void Promise.resolve(onRemoveFromLive(pendingRemoval.target)).then(() => {
              setPendingRemoval(null);
            });
          }}
          onCancel={() => setPendingRemoval(null)}
        />
      )}
    </div>
  );
}
