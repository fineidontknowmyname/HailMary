import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import type { PortfolioDraft, PortfolioPhotoAsset, PortfolioPreview, PortfolioRemoval, PortfolioWorkspace } from '@hailmary/types/src/portfolio';
import { requestAuth } from '../auth/authFlow';
import { useAuth } from '../auth/useAuth';
import { PortfolioEditor } from '../components/portfolio';
import type { PortfolioBusyAction } from '../components/portfolio/types';
import {
  areDraftsEqual,
  rebasePortfolioDraft,
  resolvePortfolioDraftConflict,
  type PortfolioConflictField,
  type PortfolioDraftConflicts,
} from '../components/portfolio/portfolioEditorUtils';
import { StatusMessage } from '../components/ui/StatusMessage';
import { api, ApiError } from '../lib/api';

const LegacyPortfolioPage = lazy(() => import('./LegacyPortfolioPage'));
const workspacePath = '/api/portfolio/workspace';
const photoIdPattern = /^[a-f0-9-]{36}$/i;

export default function PortfolioPage() {
  const { user, isLoggedIn, loading } = useAuth();
  if (loading) return <WorkspaceStatus>Loading portfolio…</WorkspaceStatus>;
  if (!isLoggedIn || !user) {
    return <WorkspaceStatus><button className="reference-primary px-4 py-2" onClick={() => requestAuth()}>Sign in to edit your portfolio</button></WorkspaceStatus>;
  }
  return <PortfolioWorkspacePage key={user.id} />;
}

function WorkspaceStatus({ children }: { children: React.ReactNode }) {
  return <section className="mx-auto max-w-3xl space-y-3 p-6"><h1 className="text-2xl font-bold">Portfolio</h1>{children}</section>;
}

function DraftConflictResolution({
  workspace,
  conflicts,
  onChoose,
}: {
  workspace: PortfolioWorkspace;
  conflicts: PortfolioDraftConflicts;
  onChoose: (field: PortfolioConflictField, choice: 'local' | 'saved') => void;
}) {
  return <section className="mx-auto max-w-7xl space-y-4 px-4 pt-4" aria-labelledby="portfolio-conflict-title">
    <div>
      <h2 id="portfolio-conflict-title" className="text-lg font-bold">Resolve overlapping draft changes</h2>
      <p className="text-sm" style={{ color: 'var(--muted)' }}>
        Both versions are preserved. Choose which version to keep for each section before editing or saving again.
      </p>
    </div>
    {conflicts.projects && <DraftConflictChoice
      title="Project selection"
      local={conflicts.projects.local}
      saved={conflicts.projects.saved}
      formatItem={item => `${workspace.projectOptions.find(project => project.id === item.projectId)?.title ?? item.projectId}${item.featured ? ' — Featured' : ''}`}
      onChoose={choice => onChoose('projects', choice)}
    />}
    {conflicts.evidenceKeys && <DraftConflictChoice
      title="Evidence selection"
      local={conflicts.evidenceKeys.local}
      saved={conflicts.evidenceKeys.saved}
      formatItem={key => {
        const option = workspace.evidenceOptions.find(item => item.key === key);
        return `${option?.claim?.title ?? 'Unavailable evidence'} · ${key.slice(0, 12)}`;
      }}
      onChoose={choice => onChoose('evidenceKeys', choice)}
    />}
  </section>;
}

function DraftConflictChoice<T>({
  title,
  local,
  saved,
  formatItem,
  onChoose,
}: {
  title: string;
  local: T[];
  saved: T[];
  formatItem: (item: T) => string;
  onChoose: (choice: 'local' | 'saved') => void;
}) {
  const renderVersion = (label: string, values: T[]) => <div className="space-y-2">
    <h3 className="text-sm font-semibold">{label}</h3>
    <ul className="list-disc space-y-1 pl-5 text-sm">
      {values.length ? values.map((value, index) => <li key={index}>{formatItem(value)}</li>) : <li>No items selected.</li>}
    </ul>
  </div>;

  return <fieldset className="border p-4" style={{ borderColor: 'var(--line)' }}>
    <legend className="px-2 font-semibold">{title}</legend>
    <div className="grid gap-4 md:grid-cols-2">
      {renderVersion('Your version in this tab', local)}
      {renderVersion('Latest saved version', saved)}
    </div>
    <div className="mt-4 flex flex-wrap gap-2">
      <button type="button" className="reference-outline px-3 py-2" onClick={() => onChoose('local')}>
        Keep my version
      </button>
      <button type="button" className="reference-primary px-3 py-2" onClick={() => onChoose('saved')}>
        Use latest saved version
      </button>
    </div>
  </fieldset>;
}

function usePrivatePhoto(id: string | null, attempt: number) {
  const [image, setImage] = useState<{ id: string; url: string | null; error?: string } | null>(null);
  useEffect(() => {
    if (!id || !photoIdPattern.test(id)) return;
    const controller = new AbortController();
    let url: string | undefined;
    void api.getWebp(`${workspacePath}/photos/${encodeURIComponent(id)}`, { signal: controller.signal }).then(blob => {
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(blob);
      setImage({ id, url });
    }).catch(() => {
      if (!controller.signal.aborted) setImage({ id, url: null, error: 'Could not load the private photo preview.' });
    });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, attempt]);
  return image?.id === id ? image : null;
}

function withdraw(draft: PortfolioDraft, target: PortfolioRemoval): PortfolioDraft {
  if (target.kind === 'project') return { ...draft, projects: draft.projects.filter(project => project.projectId !== target.projectId) };
  if (target.kind === 'evidence') return { ...draft, evidenceKeys: draft.evidenceKeys.filter(key => key !== target.key) };
  return draft.photoAssetId === target.assetId ? { ...draft, photoAssetId: null } : draft;
}

function PortfolioWorkspacePage() {
  const [workspace, setWorkspace] = useState<PortfolioWorkspace | null>(null);
  const [draft, setDraft] = useState<PortfolioDraft | null>(null);
  const [draftConflicts, setDraftConflicts] = useState<PortfolioDraftConflicts>({});
  const [preview, setPreview] = useState<PortfolioPreview | null>(null);
  const [stagedPhoto, setStagedPhoto] = useState<PortfolioPhotoAsset | null>(null);
  const [legacy, setLegacy] = useState(false);
  const [busy, setBusy] = useState<PortfolioBusyAction>(null);
  const [allowing, setAllowing] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [failure, setFailure] = useState<ApiError | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [uncertain, setUncertain] = useState(false);
  const [photoAttempt, setPhotoAttempt] = useState(0);
  const lifecycle = useRef<AbortController | null>(null);
  const locked = useRef(false);
  const pending = useRef<{ key: string; id: string } | null>(null);
  const draftRef = useRef<PortfolioDraft | null>(null);
  const image = usePrivatePhoto(draft?.photoAssetId ?? null, photoAttempt);

  const setCurrentDraft = useCallback((next: PortfolioDraft | null) => {
    draftRef.current = next;
    setDraft(next);
  }, []);

  const loadWorkspace = useCallback(async (signal: AbortSignal, allowLegacy: boolean, base?: PortfolioDraft) => {
    const localDraft = draftRef.current;
    try {
      const saved = await api.get<PortfolioWorkspace>(`${workspacePath}/current`, { signal });
      if (signal.aborted) return;
      setWorkspace(saved);
      if (base && localDraft) {
        const rebased = rebasePortfolioDraft(base, localDraft, saved.draft);
        setCurrentDraft(rebased.draft);
        setDraftConflicts(rebased.conflicts);
      } else {
        setCurrentDraft(saved.draft);
        setDraftConflicts({});
      }
      setPreview(null);
      if (!base) setStagedPhoto(null);
      pending.current = null;
      setUncertain(false);
    } catch (error) {
      if (signal.aborted) return;
      if (allowLegacy && error instanceof ApiError && error.status === 404) setLegacy(true);
      else throw error;
    }
  }, [setCurrentDraft]);

  useEffect(() => {
    const controller = new AbortController();
    lifecycle.current = controller;
    void loadWorkspace(controller.signal, true).catch(error => {
      if (!controller.signal.aborted) setFailure(toFailure(error));
    });
    return () => controller.abort();
  }, [loadWorkspace]);

  async function run(action: NonNullable<PortfolioBusyAction>, task: (signal: AbortSignal) => Promise<void>) {
    const signal = lifecycle.current?.signal;
    if (!signal || signal.aborted || locked.current) return;
    locked.current = true;
    setBusy(action);
    setFailure(null);
    setPhotoError(null);
    setMessage(null);
    try {
      await task(signal);
    } catch (error) {
      if (!signal.aborted) {
        const failed = toFailure(error);
        setFailure(failed);
        if (action === 'photo') setPhotoError(failed.message);
        if (failed.code === 'PORTFOLIO_PREVIEW_STALE') setPreview(null);
      }
    } finally {
      locked.current = false;
      if (!signal.aborted) {
        setBusy(null);
        setAllowing(null);
        setRemoving(null);
      }
    }
  }

  async function write<T>(key: string, send: (requestId: string) => Promise<T>): Promise<T> {
    if (pending.current && pending.current.key !== key) {
      throw new ApiError('Check saved state before starting another action.', 409, 'PORTFOLIO_RECONCILE');
    }
    const request = pending.current ?? { key, id: crypto.randomUUID() };
    try {
      const saved = await send(request.id);
      pending.current = null;
      setUncertain(false);
      return saved;
    } catch (error) {
      if (error instanceof ApiError && error.outcomeUnknown) {
        pending.current = request;
        setUncertain(true);
      } else {
        pending.current = null;
        setUncertain(false);
      }
      throw error;
    }
  }

  const reload = () => run('reload', signal => loadWorkspace(signal, !workspace, workspace?.draft));
  if (legacy) return <Suspense fallback={<WorkspaceStatus>Loading portfolio…</WorkspaceStatus>}><LegacyPortfolioPage /></Suspense>;
  if (!workspace || !draft) {
    return <WorkspaceStatus>{failure ? <>
      <StatusMessage tone="error" message={failure.message} />
      <button className="reference-outline px-4 py-2" disabled={Boolean(busy)} onClick={() => void reload()}>Retry</button>
    </> : 'Loading portfolio…'}</WorkspaceStatus>;
  }

  function updateDraft(next: PortfolioDraft) {
    setCurrentDraft(next);
    setFailure(previous => previous?.code === 'PORTFOLIO_CONFLICT' ? previous : null);
  }

  function resolveDraftConflict(field: PortfolioConflictField, choice: 'local' | 'saved') {
    if (!draft) return;
    const resolved = resolvePortfolioDraftConflict(draft, draftConflicts, field, choice);
    setCurrentDraft(resolved.draft);
    setDraftConflicts(resolved.conflicts);
  }

  async function change(
    action: 'save' | 'publish' | 'unpublish' | 'remove' | 'allow',
    path: string,
    payload: object,
    mergeDraft?: (local: PortfolioDraft) => PortfolioDraft,
    projectId?: string,
    removalKey?: string,
  ) {
    if (!workspace || !draft) return;
    const hadLocalEdits = !areDraftsEqual(draft, workspace.draft);
    await run(action, async signal => {
      if (projectId) setAllowing(projectId);
      if (removalKey) setRemoving(removalKey);
      const body = { expectedRevision: workspace.revision, ...payload };
      const endpoint = workspacePath + path;
      const method = path === '/draft' ? api.put<PortfolioWorkspace> : api.post<PortfolioWorkspace>;
      const saved = await write(path + JSON.stringify(body), requestId => method(endpoint, { ...body, requestId }, { signal }));
      if (signal.aborted) return;
      setWorkspace(saved);
      const currentDraft = draftRef.current;
      setCurrentDraft(hadLocalEdits && mergeDraft && currentDraft ? mergeDraft(currentDraft) : saved.draft);
      setDraftConflicts({});
      setPreview(null);
      setMessage(path === '/draft' ? 'Draft saved.' : path === '/publish' ? 'Portfolio published.' :
        path === '/unpublish' ? 'Portfolio unpublished.' : path === '/remove' ? 'Removed from the live portfolio and draft.' : 'Project sharing allowed.');
    });
  }

  const editorWorkspace = stagedPhoto?.id === draft.photoAssetId ? { ...workspace, photo: stagedPhoto } : workspace;
  const renderPreview = preview?.page.profile.photo && !image?.url ? { ...preview, publishToken: null } : preview;
  const hasDraftConflicts = Boolean(draftConflicts.projects || draftConflicts.evidenceKeys);
  return <>
    {hasDraftConflicts && <DraftConflictResolution
      workspace={workspace}
      conflicts={draftConflicts}
      onChoose={resolveDraftConflict}
    />}
    {uncertain && <div className="mx-auto max-w-7xl px-4 pt-4">
      <StatusMessage tone="warning" message="The last request may have completed. Retry the same action or check saved state."
        action={<button className="reference-outline px-3 py-2" disabled={Boolean(busy)} onClick={() => void reload()}>Check saved state</button>} />
    </div>}
    <PortfolioEditor
      workspace={editorWorkspace}
      draft={draft}
      preview={renderPreview}
      hasUnresolvedDraftConflicts={hasDraftConflicts}
      photoPreviewUrl={image?.url ?? null}
      liveProjectIds={workspace.live?.projectIds ?? []}
      liveEvidenceKeys={workspace.live?.evidenceKeys ?? []}
      livePhotoAssetId={workspace.live?.photoAssetId ?? null}
      onDraftChange={updateDraft}
      onSaveDraft={next => change('save', '/draft', { draft: next })}
      onRequestPreview={() => run('preview', async signal => {
        if (image?.error) setPhotoAttempt(attempt => attempt + 1);
        const reviewed = await api.get<PortfolioPreview>(`${workspacePath}/preview`, { signal });
        if (signal.aborted) return;
        if (reviewed.revision !== workspace.revision) throw new ApiError('The portfolio changed. Reload the workspace.', 409, 'PORTFOLIO_CONFLICT');
        setPreview(reviewed);
        if (!reviewed.publishToken && reviewed.issues.length === 0) setMessage('Preview loaded. Publishing is currently unavailable.');
      })}
      onPublish={publishToken => change('publish', '/publish', { publishToken })}
      onUnpublish={() => change('unpublish', '/unpublish', {}, local => local)}
      onAllowProject={projectId => change('allow', '/projects/allow', { projectId }, local => local, projectId)}
      onRemoveFromLive={target => change('remove', '/remove', { target }, local => withdraw(local, target), undefined,
        target.kind === 'photo' ? 'photo' : target.kind === 'project' ? `project:${target.projectId}` : `evidence:${target.key}`)}
      onUploadPhoto={file => run('photo', async signal => {
        if (file.size > 5 * 1024 * 1024) throw new ApiError('Choose a photo under 5 MiB.', 413);
        const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
        const key = 'photo:' + Array.from(new Uint8Array(digest)).join(',');
        if (signal.aborted) return;
        const asset = await write(key, requestId => {
          const form = new FormData();
          form.set('requestId', requestId);
          form.set('file', file);
          return api.upload<PortfolioPhotoAsset>(`${workspacePath}/photos`, form, { signal });
        });
        if (signal.aborted) return;
        setStagedPhoto(asset);
        const currentDraft = draftRef.current;
        if (currentDraft) setCurrentDraft({ ...currentDraft, photoAssetId: asset.id });
        setMessage('Photo added to your draft.');
      })}
      onReloadWorkspace={reload}
      onCopyLiveLink={async url => {
        try { await navigator.clipboard.writeText(url); }
        catch {
          setFailure(new ApiError('Could not copy the link. Open the live page to copy its address.', 0));
          throw new Error('Clipboard unavailable');
        }
      }}
      busyAction={busy}
      allowProjectBusyId={allowing}
      removingLiveTargetKey={removing}
      actionError={failure && !['PORTFOLIO_CONFLICT', 'PORTFOLIO_PREVIEW_STALE'].includes(failure.code ?? '') &&
        !photoError ? failure.message : null}
      actionMessage={message}
      photoError={photoError ?? image?.error}
      fieldErrors={failure?.code === 'PORTFOLIO_HANDLE_TAKEN' ? { handle: failure.message } : failure?.details}
      conflictDetected={failure?.code === 'PORTFOLIO_CONFLICT'}
      stalePreviewDetected={failure?.code === 'PORTFOLIO_PREVIEW_STALE'}
      onDismissError={() => setFailure(null)}
      onDismissMessage={() => setMessage(null)}
    />
  </>;
}

function toFailure(error: unknown) {
  return error instanceof ApiError ? error : new ApiError('The portfolio request could not be completed.', 0);
}
