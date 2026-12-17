import type {
  PortfolioDraft,
  PortfolioPageData,
  PortfolioPreviewIssue,
  PortfolioWorkspace,
} from '@hailmary/types/src/portfolio';
import type { PortfolioEditorTab } from './types';

export type PortfolioLifecycleBadge = 'Draft' | 'Live' | 'Unpublished changes';

export function getPortfolioStatusBadge(workspace: PortfolioWorkspace): PortfolioLifecycleBadge {
  if (!workspace.live) return 'Draft';
  return workspace.hasUnpublishedChanges ? 'Unpublished changes' : 'Live';
}

export function cloneDraft(draft: PortfolioDraft): PortfolioDraft {
  return {
    handle: draft.handle,
    theme: draft.theme,
    identity: { ...draft.identity },
    projects: draft.projects.map((p) => ({ ...p })),
    evidenceKeys: [...draft.evidenceKeys],
    photoAssetId: draft.photoAssetId,
  };
}

export function areDraftsEqual(a: PortfolioDraft, b: PortfolioDraft): boolean {
  if (a.handle !== b.handle || a.theme !== b.theme || a.photoAssetId !== b.photoAssetId) {
    return false;
  }
  const idKeys = Object.keys(a.identity) as Array<keyof PortfolioDraft['identity']>;
  if (idKeys.some((k) => (a.identity[k] ?? null) !== (b.identity[k] ?? null))) {
    return false;
  }
  if (a.projects.length !== b.projects.length) return false;
  for (let i = 0; i < a.projects.length; i++) {
    if (
      a.projects[i].projectId !== b.projects[i].projectId ||
      a.projects[i].featured !== b.projects[i].featured
    ) {
      return false;
    }
  }
  if (a.evidenceKeys.length !== b.evidenceKeys.length) return false;
  const sortedA = [...a.evidenceKeys].sort();
  const sortedB = [...b.evidenceKeys].sort();
  return sortedA.every((key, idx) => key === sortedB[idx]);
}

export function resolveEffectivePhotoSrc(
  draft: PortfolioDraft,
  workspace: PortfolioWorkspace,
  photoPreviewUrl?: string | null,
): string | null {
  if (!draft.photoAssetId) return null;
  if (photoPreviewUrl !== undefined) return photoPreviewUrl;
  if (workspace.photo && workspace.photo.id === draft.photoAssetId) {
    return workspace.photo.src;
  }
  return null;
}

/**
 * Builds `PortfolioPageData` directly from the current draft and workspace
 * options so the desktop/mobile preview reflects local edits immediately using
 * the exact same data shape and renderer as the public visitor page.
 */
export function buildPreviewPageDataFromDraft(
  draft: PortfolioDraft,
  workspace: PortfolioWorkspace,
  photoPreviewUrl?: string | null,
): PortfolioPageData {
  const optionMap = new Map(workspace.projectOptions.map((option) => [option.id, option]));
  const projects: PortfolioPageData['projects'] = [];

  for (const selection of draft.projects) {
    const option = optionMap.get(selection.projectId);
    if (!option || !option.shareAllowed) continue;
    projects.push({
      id: option.id,
      title: option.title,
      status: option.status,
      public_summary: option.public_summary,
      metrics: option.metrics,
      tech_stack: option.tech_stack,
      github_url: option.github_url,
      live_url: option.live_url,
      created_at: option.created_at,
      featured: selection.featured,
    });
  }

  const includedProjectIds = new Set(projects.map((p) => p.id));
  const evidenceMap = new Map(workspace.evidenceOptions.map((item) => [item.key, item]));
  const evidence: PortfolioPageData['evidence'] = [];
  for (const key of draft.evidenceKeys) {
    const option = evidenceMap.get(key);
    if (!option?.eligible || !option.claim) continue;
    if (option.projectId && !includedProjectIds.has(option.projectId)) continue;
    evidence.push(option.claim);
  }

  const photoSrc = resolveEffectivePhotoSrc(draft, workspace, photoPreviewUrl);
  const photo =
    draft.photoAssetId && photoSrc
      ? {
          src: photoSrc,
          width: workspace.photo?.width ?? 400,
          height: workspace.photo?.height ?? 400,
        }
      : null;

  return {
    profile: {
      ...draft.identity,
      username: draft.handle,
      portfolio_theme: draft.theme,
      photo,
    },
    projects,
    evidence,
  };
}

export function tabForIssueField(field: string): PortfolioEditorTab {
  if (field === 'handle' || field === 'theme') return 'appearance';
  if (field === 'projects' || field.startsWith('projects.') || field === 'evidenceKeys' || field.startsWith('evidenceKeys.')) {
    return 'projects';
  }
  return 'profile';
}

export function collectFieldErrors(
  issues: PortfolioPreviewIssue[],
  fieldErrors?: Record<string, string>,
): Record<string, string> {
  const merged: Record<string, string> = {};
  for (const issue of issues) {
    if (!merged[issue.field]) {
      merged[issue.field] = issue.message;
    }
  }
  if (fieldErrors) {
    for (const [field, message] of Object.entries(fieldErrors)) {
      if (message) merged[field] = message;
    }
  }
  return merged;
}

export function countIssuesByTab(errors: Record<string, string>): Record<PortfolioEditorTab, number> {
  const counts: Record<PortfolioEditorTab, number> = {
    profile: 0,
    projects: 0,
    appearance: 0,
  };
  for (const field of Object.keys(errors)) {
    counts[tabForIssueField(field)] += 1;
  }
  return counts;
}
