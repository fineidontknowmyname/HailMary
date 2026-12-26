import type {
  PortfolioDraft,
  PortfolioPreview,
  PortfolioRemoval,
  PortfolioWorkspace,
} from '@hailmary/types/src/portfolio';

export type PortfolioEditorTab = 'profile' | 'projects' | 'appearance';

export type PortfolioBusyAction =
  | 'save'
  | 'preview'
  | 'publish'
  | 'unpublish'
  | 'photo'
  | 'allow'
  | 'remove'
  | 'reload'
  | null;

export interface PortfolioEditorProps {
  /** Workspace state returned by `/api/portfolio/workspace/current` or write routes. */
  workspace: PortfolioWorkspace;
  /** Latest server preview returned by `/api/portfolio/workspace/preview`. */
  preview: PortfolioPreview | null;
  /** Optional controlled draft. When omitted, the editor manages local draft state and syncs on revision updates. */
  draft?: PortfolioDraft;
  /** Optional authenticated object URL / preview URL for `draft.photoAssetId`. Falls back to `workspace.photo?.src`. */
  photoPreviewUrl?: string | null;
  /** Optional list of project IDs currently included in the live snapshot (enables live-removal indicators). */
  liveProjectIds?: string[];
  /** Optional list of evidence keys currently included in the live snapshot. */
  liveEvidenceKeys?: string[];
  /** Optional flag indicating the live snapshot currently serves a photo. */
  livePhotoActive?: boolean;
  livePhotoAssetId?: string | null;
  /** Called whenever the user edits the local draft. */
  onDraftChange?: (draft: PortfolioDraft) => void;
  /** Persist the current draft (`PUT /api/portfolio/workspace/draft`). */
  onSaveDraft: (draft: PortfolioDraft) => void | Promise<void>;
  /** Fetch a fresh server preview & publish token (`GET /api/portfolio/workspace/preview`). */
  onRequestPreview: () => void | Promise<void>;
  /** Publish the reviewed snapshot (`POST /api/portfolio/workspace/publish`). */
  onPublish: (publishToken: string) => void | Promise<void>;
  /** Unpublish the live portfolio (`POST /api/portfolio/workspace/unpublish`). */
  onUnpublish: () => void | Promise<void>;
  /** Grant Incubator sharing opt-in for an owned project (`POST /api/portfolio/workspace/projects/allow`). */
  onAllowProject: (projectId: string) => void | Promise<void>;
  /** Upload a new photo file (`POST /api/portfolio/workspace/photos`) and attach it to draft. */
  onUploadPhoto: (file: File) => void | Promise<void>;
  /** Immediately withdraw an item from the live portfolio and draft (`POST /api/portfolio/workspace/remove`). */
  onRemoveFromLive: (target: PortfolioRemoval) => void | Promise<void>;
  /** Optional workspace reload callback for conflict recovery (409 `PORTFOLIO_CONFLICT`). */
  onReloadWorkspace?: () => void | Promise<void>;
  /** Optional link copy override. Defaults to `navigator.clipboard.writeText`. */
  onCopyLiveLink?: (url: string) => void | Promise<void>;
  /** Optional URL builder for editing a project's source details in Incubator. Defaults to `/incubator`. */
  editProjectHref?: (projectId: string) => string;
  /** Active top-level busy action. */
  busyAction?: PortfolioBusyAction;
  /** Project ID currently processing `onAllowProject`. */
  allowProjectBusyId?: string | null;
  /** Removal key currently processing `onRemoveFromLive` (e.g., `'photo'`, `'project:<id>'`, `'evidence:<key>'`). */
  removingLiveTargetKey?: string | null;
  /** Global error message (e.g., failed save, network error, publish error). */
  actionError?: string | null;
  /** Global success/status confirmation message. */
  actionMessage?: string | null;
  /** Photo-specific error message (e.g., 413 payload too large, 415 unsupported image). */
  photoError?: string | null;
  /** Field-keyed validation/conflict errors (e.g. `handle`, `identity.website_url`, `projects.<id>`). */
  fieldErrors?: Record<string, string>;
  /** True when the server returned 409 `PORTFOLIO_CONFLICT`. */
  conflictDetected?: boolean;
  /** Blocks portfolio edits until overlapping local and saved values are resolved. */
  hasUnresolvedDraftConflicts?: boolean;
  /** True when the server returned 409 `PORTFOLIO_PREVIEW_STALE`. */
  stalePreviewDetected?: boolean;
  onDismissError?: () => void;
  onDismissMessage?: () => void;
}
