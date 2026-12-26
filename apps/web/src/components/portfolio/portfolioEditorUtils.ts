import type {
  PortfolioDraft,
  PortfolioPageData,
  PortfolioProjectSelection,
  PortfolioPreviewIssue,
  PortfolioWorkspace,
} from '@hailmary/types/src/portfolio';
import type { PortfolioEditorTab } from './types';

export type PortfolioLifecycleBadge = 'Draft' | 'Live' | 'Unpublished changes';

export interface PortfolioDraftFieldConflict<T> {
  base: T;
  local: T;
  saved: T;
}

export interface PortfolioDraftConflicts {
  projects?: PortfolioDraftFieldConflict<PortfolioProjectSelection[]>;
  evidenceKeys?: PortfolioDraftFieldConflict<string[]>;
}

export type PortfolioConflictField = keyof PortfolioDraftConflicts;

export interface PortfolioDraftRebase {
  draft: PortfolioDraft;
  conflicts: PortfolioDraftConflicts;
}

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

function sameProjects(left: PortfolioProjectSelection[], right: PortfolioProjectSelection[]) {
  return left.length === right.length && left.every((item, index) =>
    item.projectId === right[index].projectId && item.featured === right[index].featured);
}

function sameProjectSelection(
  left: PortfolioProjectSelection | undefined,
  right: PortfolioProjectSelection | undefined,
) {
  return left === undefined
    ? right === undefined
    : right !== undefined && left.featured === right.featured;
}

function sameSequence(left: string[], right: string[]) {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

function insertMissingProjects(order: string[], secondary: string[], included: Set<string>) {
  for (let index = 0; index < secondary.length; index += 1) {
    const id = secondary[index];
    if (!included.has(id) || order.includes(id)) continue;
    const next = secondary.slice(index + 1).find(candidate => order.includes(candidate));
    if (next) {
      order.splice(order.indexOf(next), 0, id);
      continue;
    }
    const previous = secondary.slice(0, index).reverse().find(candidate => order.includes(candidate));
    order.splice(previous ? order.indexOf(previous) + 1 : order.length, 0, id);
  }
}

function hasInsertionOrderConflict(primary: string[], secondary: string[], included: Set<string>) {
  const positions = new Map(primary.map((id, index) => [id, index]));
  for (let index = 0; index < secondary.length; index += 1) {
    const id = secondary[index];
    if (!included.has(id) || positions.has(id)) continue;
    const previous = secondary.slice(0, index).reverse().find(candidate => positions.has(candidate));
    const next = secondary.slice(index + 1).find(candidate => positions.has(candidate));
    const previousPosition = previous ? positions.get(previous) : undefined;
    const nextPosition = next ? positions.get(next) : undefined;
    if (previousPosition !== undefined && nextPosition !== undefined && previousPosition > nextPosition) return true;
  }
  return false;
}

function rebaseProjects(
  base: PortfolioProjectSelection[],
  local: PortfolioProjectSelection[],
  saved: PortfolioProjectSelection[],
): { value: PortfolioProjectSelection[]; conflict?: PortfolioDraftFieldConflict<PortfolioProjectSelection[]> } {
  if (sameProjects(base, local)) return { value: saved.map(item => ({ ...item })) };
  if (sameProjects(base, saved) || sameProjects(local, saved)) return { value: local.map(item => ({ ...item })) };

  const baseById = new Map(base.map(item => [item.projectId, item]));
  const localById = new Map(local.map(item => [item.projectId, item]));
  const savedById = new Map(saved.map(item => [item.projectId, item]));
  const merged = new Map<string, PortfolioProjectSelection>();
  for (const id of new Set([...baseById.keys(), ...localById.keys(), ...savedById.keys()])) {
    const before = baseById.get(id);
    const edited = localById.get(id);
    const current = savedById.get(id);
    let selected: PortfolioProjectSelection | undefined;
    if (sameProjectSelection(before, edited)) selected = current;
    else if (sameProjectSelection(before, current) || sameProjectSelection(edited, current)) selected = edited;
    else return { value: local.map(item => ({ ...item })), conflict: { base, local, saved } };
    if (selected) merged.set(id, { ...selected });
  }

  const localBaseOrder = local.filter(item => baseById.has(item.projectId)).map(item => item.projectId);
  const savedBaseOrder = saved.filter(item => baseById.has(item.projectId)).map(item => item.projectId);
  const baseLocalOrder = base.filter(item => localById.has(item.projectId)).map(item => item.projectId);
  const baseSavedOrder = base.filter(item => savedById.has(item.projectId)).map(item => item.projectId);
  const localReordered = !sameSequence(baseLocalOrder, localBaseOrder);
  const savedReordered = !sameSequence(baseSavedOrder, savedBaseOrder);
  const sharedBaseIds = new Set(base.filter(item => localById.has(item.projectId) && savedById.has(item.projectId))
    .map(item => item.projectId));
  const localSharedOrder = local.filter(item => sharedBaseIds.has(item.projectId)).map(item => item.projectId);
  const savedSharedOrder = saved.filter(item => sharedBaseIds.has(item.projectId)).map(item => item.projectId);
  if (localReordered && savedReordered && !sameSequence(localSharedOrder, savedSharedOrder)) {
    return { value: local.map(item => ({ ...item })), conflict: { base, local, saved } };
  }

  const included = new Set(merged.keys());
  const primary = localReordered && !savedReordered ? local : saved;
  const secondary = primary === local ? saved : local;
  const order = primary.filter(item => included.has(item.projectId)).map(item => item.projectId);
  const secondaryOrder = secondary.map(item => item.projectId);
  if (hasInsertionOrderConflict(order, secondaryOrder, included)) {
    return { value: local.map(item => ({ ...item })), conflict: { base, local, saved } };
  }
  insertMissingProjects(order, secondaryOrder, included);
  return { value: order.flatMap(id => {
    const selection = merged.get(id);
    return selection ? [selection] : [];
  }) };
}

function sameEvidenceKeys(left: string[], right: string[]) {
  if (left.length !== right.length) return false;
  const sortedLeft = [...left].sort();
  const sortedRight = [...right].sort();
  return sortedLeft.every((key, index) => key === sortedRight[index]);
}

function rebaseEvidenceKeys(
  base: string[],
  local: string[],
  saved: string[],
): { value: string[]; conflict?: PortfolioDraftFieldConflict<string[]> } {
  if (sameEvidenceKeys(base, local)) return { value: [...saved] };
  if (sameEvidenceKeys(base, saved) || sameEvidenceKeys(local, saved)) return { value: [...local] };

  const baseKeys = new Set(base);
  const localKeys = new Set(local);
  const savedKeys = new Set(saved);
  const merged: string[] = [];
  let hasConflict = false;
  for (const key of new Set([...base, ...local, ...saved])) {
    const inBase = baseKeys.has(key);
    const inLocal = localKeys.has(key);
    const inSaved = savedKeys.has(key);
    if (inLocal === inSaved) {
      if (inLocal) merged.push(key);
    } else if (inLocal === inBase) {
      if (inSaved) merged.push(key);
    } else if (inSaved === inBase) {
      if (inLocal) merged.push(key);
    } else {
      hasConflict = true;
    }
  }
  if (hasConflict) return { value: [...local], conflict: { base, local, saved } };
  return { value: merged.sort() };
}

export function rebasePortfolioDraft(
  base: PortfolioDraft,
  local: PortfolioDraft,
  saved: PortfolioDraft,
): PortfolioDraftRebase {
  const identity = { ...saved.identity };
  for (const key of Object.keys(identity) as (keyof PortfolioDraft['identity'])[]) {
    if (JSON.stringify(base.identity[key]) !== JSON.stringify(local.identity[key])) {
      identity[key] = local.identity[key];
    }
  }

  const projects = rebaseProjects(base.projects, local.projects, saved.projects);
  const evidenceKeys = rebaseEvidenceKeys(base.evidenceKeys, local.evidenceKeys, saved.evidenceKeys);
  const conflicts: PortfolioDraftConflicts = {};
  if (projects.conflict) conflicts.projects = projects.conflict;
  if (evidenceKeys.conflict) conflicts.evidenceKeys = evidenceKeys.conflict;

  return {
    draft: {
      identity,
      handle: base.handle === local.handle ? saved.handle : local.handle,
      theme: base.theme === local.theme ? saved.theme : local.theme,
      projects: projects.value.map((item) => ({ ...item })),
      evidenceKeys: [...evidenceKeys.value],
      photoAssetId: base.photoAssetId === local.photoAssetId ? saved.photoAssetId : local.photoAssetId,
    },
    conflicts,
  };
}

export function resolvePortfolioDraftConflict(
  draft: PortfolioDraft,
  conflicts: PortfolioDraftConflicts,
  field: PortfolioConflictField,
  choice: 'local' | 'saved',
): PortfolioDraftRebase {
  const remaining = { ...conflicts };
  if (field === 'projects') {
    const conflict = conflicts.projects;
    if (!conflict) return { draft, conflicts };
    const selected = choice === 'local' ? conflict.local : conflict.saved;
    delete remaining.projects;
    return {
      draft: { ...draft, projects: selected.map((item) => ({ ...item })) },
      conflicts: remaining,
    };
  }

  const conflict = conflicts.evidenceKeys;
  if (!conflict) return { draft, conflicts };
  const selected = choice === 'local' ? conflict.local : conflict.saved;
  delete remaining.evidenceKeys;
  return {
    draft: { ...draft, evidenceKeys: [...selected] },
    conflicts: remaining,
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
