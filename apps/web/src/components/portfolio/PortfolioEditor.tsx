import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  RefreshCw,
  Save,
  Send,
} from 'lucide-react';
import type {
  PortfolioDraft,
  PortfolioIdentity,
  PortfolioProjectSelection,
  PortfolioTheme,
} from '@hailmary/types/src/portfolio';
import { ConfirmationDialog } from '../ui/ConfirmationDialog';
import { StatusMessage } from '../ui/StatusMessage';
import { PortfolioAppearanceSection } from './PortfolioAppearanceSection';
import {
  areDraftsEqual,
  buildPreviewPageDataFromDraft,
  cloneDraft,
  collectFieldErrors,
  countIssuesByTab,
  getPortfolioStatusBadge,
  resolveEffectivePhotoSrc,
} from './portfolioEditorUtils';
import { PortfolioPreviewPane } from './PortfolioPreviewPane';
import { PortfolioProfileSection } from './PortfolioProfileSection';
import { PortfolioProjectsSection } from './PortfolioProjectsSection';
import type { PortfolioEditorProps, PortfolioEditorTab } from './types';

const TABS: { id: PortfolioEditorTab; label: string }[] = [
  { id: 'profile', label: 'Profile' },
  { id: 'projects', label: 'Projects' },
  { id: 'appearance', label: 'Appearance' },
];

export function PortfolioEditor({
  workspace,
  preview,
  draft: controlledDraft,
  photoPreviewUrl,
  liveProjectIds,
  liveEvidenceKeys,
  livePhotoActive,
  livePhotoAssetId: publishedPhotoId,
  onDraftChange,
  onSaveDraft,
  onRequestPreview,
  onPublish,
  onUnpublish,
  onAllowProject,
  onUploadPhoto,
  onRemoveFromLive,
  onReloadWorkspace,
  onCopyLiveLink,
  editProjectHref,
  busyAction = null,
  allowProjectBusyId = null,
  removingLiveTargetKey = null,
  actionError = null,
  actionMessage = null,
  photoError = null,
  fieldErrors,
  conflictDetected = false,
  hasUnresolvedDraftConflicts = false,
  stalePreviewDetected = false,
  onDismissError,
  onDismissMessage,
}: PortfolioEditorProps) {
  const [activeTab, setActiveTab] = useState<PortfolioEditorTab>('profile');
  const [internalDraft, setInternalDraft] = useState<PortfolioDraft>(() => cloneDraft(workspace.draft));
  const [copied, setCopied] = useState(false);
  const [confirmUnpublish, setConfirmUnpublish] = useState(false);

  // Sync internal draft when server revision or saved draft updates (unless controlled).
  useEffect(() => {
    if (controlledDraft !== undefined) return;
    setInternalDraft(cloneDraft(workspace.draft));
  }, [controlledDraft, workspace.revision, workspace.draft]);

  const draft = controlledDraft ?? internalDraft;

  function updateDraft(updater: (current: PortfolioDraft) => PortfolioDraft) {
    const next = updater(draft);
    if (controlledDraft === undefined) {
      setInternalDraft(next);
    }
    onDraftChange?.(next);
  }

  const isBusy = busyAction !== null;
  const isLocked = isBusy || hasUnresolvedDraftConflicts;
  const hasUnsavedDraftEdits = useMemo(
    () => !areDraftsEqual(draft, workspace.draft),
    [draft, workspace.draft],
  );

  const previewMatchesSavedDraft = Boolean(preview && preview.revision === workspace.revision);
  const freshPreviewRequired =
    !hasUnsavedDraftEdits && (!previewMatchesSavedDraft || stalePreviewDetected);
  const activePreviewIssues = useMemo(
    () => (previewMatchesSavedDraft && preview ? preview.issues : []),
    [previewMatchesSavedDraft, preview],
  );

  const mergedFieldErrors = useMemo(
    () => collectFieldErrors(activePreviewIssues, fieldErrors),
    [activePreviewIssues, fieldErrors],
  );
  const tabIssueCounts = useMemo(
    () => countIssuesByTab(mergedFieldErrors),
    [mergedFieldErrors],
  );

  const canSaveDraft = hasUnsavedDraftEdits && !isLocked && !conflictDetected;
  const canRequestPreview = !hasUnsavedDraftEdits && !isLocked && !conflictDetected;
  const canPublish = Boolean(
    !isLocked &&
      !conflictDetected &&
      !stalePreviewDetected &&
      !hasUnsavedDraftEdits &&
      previewMatchesSavedDraft &&
      preview?.publishToken &&
      activePreviewIssues.length === 0,
  );

  const lifecycleBadge = getPortfolioStatusBadge(workspace);
  const effectivePhotoSrc = resolveEffectivePhotoSrc(draft, workspace, photoPreviewUrl);
  const livePhotoAssetId =
    publishedPhotoId !== undefined ? publishedPhotoId :
    workspace.live && (livePhotoActive ?? Boolean(workspace.photo))
      ? workspace.photo?.id ?? draft.photoAssetId
      : null;

  const previewPageData = useMemo(() => {
    if (!hasUnsavedDraftEdits && previewMatchesSavedDraft && preview) {
      if (photoPreviewUrl !== undefined && preview.page.profile.photo) {
        return {
          ...preview.page,
          profile: {
            ...preview.page.profile,
            photo: photoPreviewUrl ? { ...preview.page.profile.photo, src: photoPreviewUrl } : null,
          },
        };
      }
      return preview.page;
    }
    return buildPreviewPageDataFromDraft(draft, workspace, photoPreviewUrl);
  }, [draft, hasUnsavedDraftEdits, photoPreviewUrl, preview, previewMatchesSavedDraft, workspace]);

  async function handleCopyLiveLink() {
    if (!workspace.live?.url) return;
    try {
      if (onCopyLiveLink) {
        await onCopyLiveLink(workspace.live.url);
      } else {
        await navigator.clipboard.writeText(workspace.live.url);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard errors can occur in restricted environments; parent can provide onCopyLiveLink.
    }
  }

  function handleTabKeyDown(event: React.KeyboardEvent, index: number) {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const nextIndex = event.key === 'ArrowRight' ? (index + 1) % TABS.length : (index - 1 + TABS.length) % TABS.length;
    setActiveTab(TABS[nextIndex].id);
    event.currentTarget.parentElement?.querySelector<HTMLButtonElement>(`#portfolio-tab-${TABS[nextIndex].id}`)?.focus();
  }

  // Determine the single primary next step in Save draft → Preview → Publish
  const primaryStep: 'save' | 'preview' | 'publish' = hasUnsavedDraftEdits
    ? 'save'
    : freshPreviewRequired
      ? 'preview'
      : 'publish';

  const statusToneStyles: Record<typeof lifecycleBadge, React.CSSProperties> = {
    Draft: {
      borderColor: 'var(--control-border)',
      background: 'var(--surface2)',
      color: 'var(--ink)',
    },
    Live: {
      borderColor: 'var(--green)',
      background: 'color-mix(in srgb, var(--green) 14%, var(--surface))',
      color: 'var(--green)',
    },
    'Unpublished changes': {
      borderColor: 'var(--warning)',
      background: 'color-mix(in srgb, var(--warning) 14%, var(--surface))',
      color: 'var(--warning)',
    },
  };

  return (
    <div className="min-h-full py-6 px-4 sm:px-8" style={{ color: 'var(--ink)' }}>
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Header & Publishing Stepper */}
        <header
          className="reference-panel p-4 sm:p-5 space-y-4"
          aria-label="Portfolio publishing controls"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl sm:text-3xl font-bold m-0" style={{ color: 'var(--ink)' }}>
                  Portfolio
                </h1>
                <span
                  className="inline-flex items-center px-2.5 py-1 border text-xs font-mono uppercase tracking-wider font-semibold"
                  style={statusToneStyles[lifecycleBadge]}
                  data-portfolio-status={lifecycleBadge}
                >
                  {lifecycleBadge}
                </span>
                {hasUnsavedDraftEdits && (
                  <span
                    className="inline-flex items-center px-2 py-0.5 border text-[11px] font-mono"
                    style={{ borderColor: 'var(--line)', color: 'var(--muted)', background: 'var(--surface2)' }}
                  >
                    Unsaved edits
                  </span>
                )}
              </div>
              <p className="text-sm m-0" style={{ color: 'var(--muted)' }}>
                Save your draft, review the live preview, and publish when ready.
              </p>
            </div>

            {/* Save draft → Preview → Publish Flow */}
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Publishing workflow">
              <button
                type="button"
                disabled={!canSaveDraft}
                onClick={() => void onSaveDraft(draft)}
                className={`${primaryStep === 'save' ? 'reference-primary' : 'reference-outline'} inline-flex items-center gap-1.5 px-4 py-2 text-xs disabled:opacity-45`}
              >
                {busyAction === 'save' ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    Saving draft…
                  </>
                ) : hasUnsavedDraftEdits ? (
                  <>
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    Save draft
                  </>
                ) : (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Draft saved
                  </>
                )}
              </button>

              <ArrowRight className="h-3.5 w-3.5 hidden sm:inline" style={{ color: 'var(--muted)' }} aria-hidden="true" />

              <button
                type="button"
                disabled={!canRequestPreview}
                onClick={() => void onRequestPreview()}
                title={hasUnsavedDraftEdits ? 'Save draft before previewing' : undefined}
                className={`${primaryStep === 'preview' ? 'reference-primary' : 'reference-outline'} inline-flex items-center gap-1.5 px-4 py-2 text-xs disabled:opacity-45`}
              >
                {busyAction === 'preview' ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    Checking…
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    {freshPreviewRequired ? 'Preview' : 'Refresh preview'}
                  </>
                )}
              </button>

              <ArrowRight className="h-3.5 w-3.5 hidden sm:inline" style={{ color: 'var(--muted)' }} aria-hidden="true" />

              <button
                type="button"
                disabled={!canPublish}
                onClick={() => {
                  if (preview?.publishToken) void onPublish(preview.publishToken);
                }}
                className={`${primaryStep === 'publish' ? 'reference-primary' : 'reference-outline'} inline-flex items-center gap-1.5 px-4 py-2 text-xs disabled:opacity-45`}
              >
                {busyAction === 'publish' ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    Publishing…
                  </>
                ) : (
                  <>
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    Publish
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Workflow status & Live Link Strip */}
          <div
            className="pt-3 border-t flex flex-wrap items-center justify-between gap-3 text-xs"
            style={{ borderColor: 'var(--line)' }}
          >
            <div className="min-w-0 flex-1 space-y-1">
              {workspace.live ? (
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="font-mono uppercase tracking-wider" style={{ color: 'var(--green)' }}>
                    Public URL:
                  </span>
                  <code className="font-mono break-all" style={{ color: 'var(--ink)' }}>
                    {workspace.live.url}
                  </code>
                </div>
              ) : (
                <span style={{ color: 'var(--muted)' }}>
                  {draft.handle?.trim()
                    ? `Reserved path: /u/${draft.handle.trim()} (not live until published)`
                    : 'Choose a portfolio address and publish to get a public link.'}
                </span>
              )}

              {freshPreviewRequired && !hasUnsavedDraftEdits && (
                <p className="m-0 font-mono" style={{ color: 'var(--warning)' }}>
                  Fresh preview required before publishing.
                </p>
              )}
            </div>

            {/* Copy link, Open live page, Unpublish with clear independent states */}
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                disabled={!workspace.live}
                onClick={() => void handleCopyLiveLink()}
                aria-live="polite"
                className="reference-outline inline-flex items-center gap-1.5 px-3 py-1.5 text-xs disabled:opacity-45"
                style={{ minHeight: 38 }}
                title={workspace.live ? 'Copy public portfolio link' : 'Publish portfolio to copy link'}
              >
                <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {copied ? 'Copied' : 'Copy link'}
              </button>

              {workspace.live ? (
                <a
                  href={workspace.live.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="reference-outline !inline-flex items-center gap-1.5 px-3 py-1.5 text-xs no-underline"
                  style={{ minHeight: 38, color: 'var(--ink)' }}
                >
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Open live page
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  className="reference-outline inline-flex items-center gap-1.5 px-3 py-1.5 text-xs opacity-45"
                  style={{ minHeight: 38 }}
                  title="Publish portfolio to open live page"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  Open live page
                </button>
              )}

              <button
                type="button"
                disabled={!workspace.live || isLocked}
                onClick={() => setConfirmUnpublish(true)}
                className="reference-outline inline-flex items-center gap-1.5 px-3 py-1.5 text-xs disabled:opacity-45"
                style={{
                  minHeight: 38,
                  borderColor: workspace.live ? 'var(--red)' : 'var(--control-border)',
                  color: workspace.live ? 'var(--red)' : 'var(--muted)',
                }}
                title={workspace.live ? 'Take your public portfolio offline' : 'Portfolio is not currently live'}
              >
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                {busyAction === 'unpublish' ? 'Unpublishing…' : 'Unpublish'}
              </button>
            </div>
          </div>
        </header>

        {/* Global Status Messages */}
        {conflictDetected && (
          <StatusMessage
            tone="warning"
            title="Revision conflict"
            message="This portfolio was updated in another session. Reload the workspace before saving or publishing."
            action={
              onReloadWorkspace && (
                <button
                  type="button"
                  disabled={busyAction === 'reload'}
                  onClick={() => void onReloadWorkspace()}
                  className="reference-outline inline-flex items-center gap-1.5 px-3 py-1.5 text-xs shrink-0"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  {busyAction === 'reload' ? 'Reloading…' : 'Reload workspace'}
                </button>
              )
            }
          />
        )}

        {stalePreviewDetected && !conflictDetected && (
          <StatusMessage
            tone="warning"
            title="Preview expired"
            message="Your draft or project eligibility changed since the last preview. Run Preview again before publishing."
            action={
              <button
                type="button"
                disabled={!canRequestPreview}
                onClick={() => void onRequestPreview()}
                className="reference-outline px-3 py-1.5 text-xs shrink-0"
              >
                Refresh preview
              </button>
            }
          />
        )}

        {actionError && (
          <StatusMessage
            tone="error"
            message={actionError}
            onDismiss={onDismissError}
            action={
              hasUnsavedDraftEdits && (
                <button
                  type="button"
                  disabled={!canSaveDraft}
                  onClick={() => void onSaveDraft(draft)}
                  className="reference-outline px-3 py-1.5 text-xs shrink-0"
                >
                  Retry save
                </button>
              )
            }
          />
        )}

        {actionMessage && (
          <StatusMessage tone="success" message={actionMessage} onDismiss={onDismissMessage} />
        )}

        {/* Main Workspace Grid: Editor Controls + Desktop/Mobile Themed Preview */}
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] gap-6 items-start">
          {/* Left Column: Profile | Projects | Appearance */}
          <div className="reference-panel min-w-0">
            <div
              role="tablist"
              aria-label="Portfolio sections"
              className="flex flex-wrap border-b"
              style={{ borderColor: 'var(--line)', background: 'var(--surface2)' }}
            >
              {TABS.map((tab, idx) => {
                const selected = activeTab === tab.id;
                const issueCount = tabIssueCounts[tab.id];
                return (
                  <button
                    key={tab.id}
                    id={`portfolio-tab-${tab.id}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={`portfolio-panel-${tab.id}`}
                    tabIndex={selected ? 0 : -1}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                    onClick={() => setActiveTab(tab.id)}
                    className="flex-1 min-w-[100px] px-4 py-3 text-xs sm:text-sm font-mono uppercase tracking-wider flex items-center justify-center gap-2 border-b-2 transition-colors"
                    style={{
                      minHeight: 48,
                      borderBottomColor: selected ? 'var(--red)' : 'transparent',
                      background: selected ? 'var(--surface)' : 'transparent',
                      color: selected ? 'var(--ink)' : 'var(--muted)',
                      fontWeight: selected ? 700 : 500,
                    }}
                  >
                    <span>{tab.label}</span>
                    {issueCount > 0 && (
                      <span
                        className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold"
                        style={{ background: 'var(--red)', color: '#FFFFFF' }}
                        aria-label={`${issueCount} issues`}
                      >
                        {issueCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="p-4 sm:p-6">
              {activeTab === 'profile' && (
                <div
                  id="portfolio-panel-profile"
                  role="tabpanel"
                  aria-labelledby="portfolio-tab-profile"
                >
                  <PortfolioProfileSection
                    identity={draft.identity}
                    handle={draft.handle}
                    photoAssetId={draft.photoAssetId}
                    photoSrc={effectivePhotoSrc}
                    livePhotoAssetId={livePhotoAssetId}
                    isLive={Boolean(workspace.live)}
                    photoBusy={busyAction === 'photo'}
                    removingPhotoFromLive={removingLiveTargetKey === 'photo'}
                    photoError={photoError}
                    fieldErrors={mergedFieldErrors}
                    disabled={isLocked}
                    onIdentityChange={(patch: Partial<PortfolioIdentity>) =>
                      updateDraft((curr) => ({
                        ...curr,
                        identity: { ...curr.identity, ...patch },
                      }))
                    }
                    onUploadPhoto={onUploadPhoto}
                    onRemovePhotoFromDraft={() =>
                      updateDraft((curr) => ({ ...curr, photoAssetId: null }))
                    }
                    onRemoveFromLive={onRemoveFromLive}
                  />
                </div>
              )}

              {activeTab === 'projects' && (
                <div
                  id="portfolio-panel-projects"
                  role="tabpanel"
                  aria-labelledby="portfolio-tab-projects"
                >
                  <PortfolioProjectsSection
                    selections={draft.projects}
                    projectOptions={workspace.projectOptions}
                    evidenceKeys={draft.evidenceKeys}
                    evidenceOptions={workspace.evidenceOptions}
                    isLive={Boolean(workspace.live)}
                    liveProjectIds={liveProjectIds}
                    liveEvidenceKeys={liveEvidenceKeys}
                    fieldErrors={mergedFieldErrors}
                    allowProjectBusyId={allowProjectBusyId}
                    removingLiveTargetKey={removingLiveTargetKey}
                    disabled={isLocked}
                    editProjectHref={editProjectHref}
                    onChangeSelections={(projects: PortfolioProjectSelection[]) =>
                      updateDraft((curr) => ({ ...curr, projects }))
                    }
                    onChangeEvidenceKeys={(evidenceKeys: string[]) =>
                      updateDraft((curr) => ({ ...curr, evidenceKeys }))
                    }
                    onAllowProject={onAllowProject}
                    onRemoveFromLive={onRemoveFromLive}
                  />
                </div>
              )}

              {activeTab === 'appearance' && (
                <div
                  id="portfolio-panel-appearance"
                  role="tabpanel"
                  aria-labelledby="portfolio-tab-appearance"
                >
                  <PortfolioAppearanceSection
                    theme={draft.theme}
                    handle={draft.handle}
                    reservedHandle={workspace.reservedHandle}
                    live={workspace.live}
                    hasUnpublishedChanges={workspace.hasUnpublishedChanges}
                    fieldErrors={mergedFieldErrors}
                    disabled={isLocked}
                    copied={copied}
                    unpublishing={busyAction === 'unpublish'}
                    onThemeChange={(theme: PortfolioTheme) =>
                      updateDraft((curr) => ({ ...curr, theme }))
                    }
                    onHandleChange={(handle: string | null) =>
                      updateDraft((curr) => ({ ...curr, handle }))
                    }
                    onCopyLink={() => void handleCopyLiveLink()}
                    onRequestUnpublish={() => setConfirmUnpublish(true)}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Shared Desktop / Mobile Preview */}
          <div className="xl:sticky xl:top-6 min-w-0">
            <PortfolioPreviewPane
              data={previewPageData}
              hasUnsavedDraftEdits={hasUnsavedDraftEdits}
              freshPreviewRequired={freshPreviewRequired}
              issues={activePreviewIssues}
              canPublish={canPublish}
              revision={workspace.revision}
              onJumpToTab={setActiveTab}
            />
          </div>
        </div>
      </div>

      {confirmUnpublish && (
        <ConfirmationDialog
          title="Unpublish your portfolio?"
          description="Your public portfolio link will stop responding to visitors. Your draft edits and reserved handle remain saved so you can republish anytime."
          busy={busyAction === 'unpublish'}
          onConfirm={() => {
            void Promise.resolve(onUnpublish()).then(() => {
              setConfirmUnpublish(false);
            });
          }}
          onCancel={() => setConfirmUnpublish(false)}
        />
      )}
    </div>
  );
}

export default PortfolioEditor;
