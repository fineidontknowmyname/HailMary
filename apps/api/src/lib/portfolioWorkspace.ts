import { isDeepStrictEqual } from 'node:util';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { portfolioPath, RESERVED_HANDLES } from '@hailmary/types/pageCatalog.cjs';
import type {
  PortfolioDraft, PortfolioEvidenceOption, PortfolioIdentity, PortfolioPageData, PortfolioPhotoAsset, PortfolioPreview, PortfolioProjectOption,
  PortfolioWorkspace, PortfolioWriteRequest, PublishedPortfolio, SavePortfolioDraftRequest,
} from '@hailmary/types/src/portfolio';
import { showcaseCandidates } from '../learning/evidenceShowcase';
import { ApiError } from '../middleware/errorHandler';
import { safePublicLink } from './publicPortfolio';
import { ownerPhoto, publicPhoto } from './portfolioPhotos';
import { supabase } from './supabase';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const evidencePattern = /^[a-f0-9]{64}$/;
const handlePattern = /^[a-z0-9][a-z0-9_-]{2,29}$/i;
const textFields = { name: 120, headline: 120, bio: 2000, location: 200, leetcode_username: 100, hackerrank_username: 100 } as const;
const linkFields = ['github_url', 'linkedin_url', 'twitter_url', 'reddit_url', 'website_url'] as const;

function invalid(field: string, reason: string): never {
  throw new ApiError(400, 'PORTFOLIO_INVALID_DRAFT', 'Check the highlighted portfolio field.', { [field]: reason });
}

function record(value: unknown, fields: readonly string[], field: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid(field, 'Provide an object.');
  const object = value as Record<string, unknown>;
  if (Object.keys(object).length !== fields.length || fields.some(key => !Object.prototype.hasOwnProperty.call(object, key))) {
    invalid(field, 'Send exactly the fields in the portfolio contract.');
  }
  return object;
}

function boundedText(value: unknown, limit: number, field: string): string | null {
  if (value === null) return null;
  if (typeof value !== 'string' || value.length > limit) invalid(field, `Use up to ${limit} characters.`);
  return value.trim() || null;
}

function identityFrom(value: unknown): PortfolioIdentity {
  const identity = record(value, [...Object.keys(textFields), ...linkFields], 'identity');
  const text = Object.entries(textFields).map(([key, limit]) => [key, boundedText(identity[key], limit, `identity.${key}`)]);
  const links = linkFields.map(key => {
    const supplied = boundedText(identity[key], 2048, `identity.${key}`);
    const normalized = safePublicLink(supplied);
    if (supplied && !normalized) invalid(`identity.${key}`, 'Use an HTTP or HTTPS URL without credentials.');
    return [key, normalized];
  });
  return Object.fromEntries([...text, ...links]) as unknown as PortfolioIdentity;
}

function parseWriteFields(body: Record<string, unknown>): PortfolioWriteRequest {
  if (typeof body.requestId !== 'string' || !uuidPattern.test(body.requestId)) invalid('requestId', 'Provide a UUID.');
  const revision = body.expectedRevision;
  if (typeof revision !== 'number' || !Number.isInteger(revision) || revision < 0 || revision >= 2147483647) {
    invalid('expectedRevision', 'Provide a valid saved revision.');
  }
  return { requestId: body.requestId.toLowerCase(), expectedRevision: revision };
}

export function parsePortfolioSave(value: unknown): SavePortfolioDraftRequest {
  const body = record(value, ['requestId', 'expectedRevision', 'draft'], 'body');
  const write = parseWriteFields(body);
  const draft = record(body.draft, ['handle', 'theme', 'identity', 'projects', 'evidenceKeys', 'photoAssetId'], 'draft');
  const handle = boundedText(draft.handle, 30, 'handle');
  if (handle && !handlePattern.test(handle)) invalid('handle', 'Use 3–30 letters, numbers, underscores or hyphens.');
  const theme = draft.theme;
  if (theme !== 'editorial' && theme !== 'minimal' && theme !== 'terminal') invalid('theme', 'Choose a supported theme.');
  if (!Array.isArray(draft.projects)) invalid('projects', 'Provide an ordered project list.');
  const projects = draft.projects.map((value: unknown) => {
    const entry = record(value, ['projectId', 'featured'], 'projects');
    if (typeof entry.projectId !== 'string' || !uuidPattern.test(entry.projectId) || typeof entry.featured !== 'boolean') {
      invalid('projects', 'Provide a valid project ID and featured preference.');
    }
    return { projectId: entry.projectId.toLowerCase(), featured: entry.featured };
  });
  if (new Set(projects.map(p => p.projectId)).size !== projects.length) invalid('projects', 'Each project can appear once.');
  if (!Array.isArray(draft.evidenceKeys) || draft.evidenceKeys.some(key => typeof key !== 'string' || !evidencePattern.test(key))) {
    invalid('evidenceKeys', 'Provide valid evidence keys.');
  }
  const evidenceKeys = [...new Set(draft.evidenceKeys as string[])].sort();
  const photoAssetId = draft.photoAssetId === null ? null : parsePortfolioAssetId(draft.photoAssetId);
  return {
    ...write,
    draft: { handle, theme, identity: identityFrom(draft.identity), projects, evidenceKeys, photoAssetId },
  };
}

interface WorkspaceRow {
  revision: number;
  draft: PortfolioDraft;
  legacyLive: { handle: string } | null;
  sourceDraft: PortfolioDraft;
  projectOptions: PortfolioProjectOption[];
  managed?: boolean;
  snapshotLive?: { handle: string; publishedAt: string } | null;
  publishedDraft?: PortfolioDraft | null;
  publishedPage?: PortfolioPageData | null;
  reservedHandle?: string | null;
  sourceStamp?: Record<string, unknown>;
  photoAsset?: Omit<PortfolioPhotoAsset, 'src'> | null;
}

export function portfolioCanonicalUrl(handle: string): string {
  const configured = process.env.PORTFOLIO_SITE_ORIGIN || (process.env.NODE_ENV === 'production' ? null : 'http://localhost:5173');
  try {
    if (!configured) throw new Error('Missing origin');
    const url = new URL(configured);
    if (url.username || url.password || url.pathname !== '/' || url.search || url.hash ||
        (url.protocol !== 'https:' && !(process.env.NODE_ENV !== 'production' && url.protocol === 'http:'))) throw new Error('Invalid origin');
    return new URL(portfolioPath(handle), url).href;
  } catch {
    throw new ApiError(503, 'PORTFOLIO_CONFIGURATION_REQUIRED', 'The public portfolio address has not been configured.');
  }
}

async function readWorkspaceState(owner: string) {
  const [result, evidence] = await Promise.all([
    supabase.rpc('portfolio_read_workspace', { p_user: owner }),
    showcaseCandidates(owner),
  ]);
  if (result.error) throw result.error;
  const row = result.data as WorkspaceRow;
  const record = row.managed ? row.snapshotLive : row.legacyLive && { ...row.legacyLive, publishedAt: null };
  const live = record ? {
    ...record, url: portfolioCanonicalUrl(record.handle),
    projectIds: row.publishedPage?.projects.map(project => project.id) ?? [],
    evidenceKeys: row.publishedDraft?.evidenceKeys ?? [],
    photoAssetId: row.publishedDraft?.photoAssetId ?? null,
  } : null;
  const evidenceOptions: PortfolioEvidenceOption[] = evidence.map(({ key, claim, portfolioEligible, projectId }) => ({
    key, claim, eligible: portfolioEligible, ...(projectId ? { projectId } : {}),
  }));
  const availableKeys = new Set(evidenceOptions.map(option => option.key));
  for (const key of new Set([...row.draft.evidenceKeys, ...(live?.evidenceKeys ?? [])])) {
    if (!availableKeys.has(key)) evidenceOptions.push({ key, claim: null, eligible: false });
  }
  const workspace: PortfolioWorkspace = {
    revision: row.revision,
    draft: row.draft,
    live,
    ...(row.reservedHandle ? { reservedHandle: row.reservedHandle } : {}),
    hasUnpublishedChanges: !live || !isDeepStrictEqual(row.draft, row.managed ? row.publishedDraft : row.sourceDraft),
    projectOptions: row.projectOptions.map(project => ({
      ...project, github_url: safePublicLink(project.github_url), live_url: safePublicLink(project.live_url),
    })),
    evidenceOptions,
    photo: row.photoAsset ? ownerPhoto(row.photoAsset) : null,
  };
  if (row.publishedPage && !workspace.hasUnpublishedChanges) {
    const effective = effectiveEvidence(row.publishedPage, row.publishedDraft?.evidenceKeys ?? [], workspace.evidenceOptions);
    workspace.hasUnpublishedChanges = !isDeepStrictEqual(buildPortfolioPreview(workspace).page, {
      ...row.publishedPage, evidence: effective,
    });
  }
  return { workspace, sourceStamp: row.sourceStamp };
}

export async function readPortfolioWorkspace(owner: string): Promise<PortfolioWorkspace> {
  return (await readWorkspaceState(owner)).workspace;
}

export async function savePortfolioDraft(owner: string, input: SavePortfolioDraftRequest): Promise<PortfolioWorkspace> {
  const { error } = await supabase.rpc('portfolio_save_draft', {
    p_user: owner, p_request: input.requestId, p_expected: input.expectedRevision, p_draft: input.draft,
  });
  if (error?.code === 'PT409') throw new ApiError(409, 'PORTFOLIO_CONFLICT', 'The portfolio changed. Reload the draft before saving.');
  if (error?.code === 'PT400') throw new ApiError(400, 'PORTFOLIO_INVALID_DRAFT', 'The draft contains unavailable content.');
  if (error) throw error;
  return readPortfolioWorkspace(owner);
}

export function buildPortfolioPreview(workspace: PortfolioWorkspace): PortfolioPreview {
  const { draft } = workspace;
  const issues: PortfolioPreview['issues'] = [];
  // A legacy handle may predate the current reserved-name rules. Keep the
  // existing address available while applying the new rules to replacements.
  const handle = draft.handle;
  const existingHandle = (workspace.live?.handle || workspace.reservedHandle)?.toLowerCase() === handle?.toLowerCase();
  if (!handle || !handlePattern.test(handle) || (!existingHandle && RESERVED_HANDLES.includes(handle.toLowerCase()))) {
    issues.push({ code: 'PORTFOLIO_HANDLE_REQUIRED', field: 'handle', message: 'Choose a valid public portfolio address.' });
  }
  const projectOptions = new Map(workspace.projectOptions.map(project => [project.id, project]));
  const projects: PortfolioPreview['page']['projects'] = [];
  for (const selection of draft.projects) {
    const option = projectOptions.get(selection.projectId);
    if (!option?.shareAllowed) {
      issues.push({
        code: 'PORTFOLIO_PROJECT_UNAVAILABLE', field: `projects.${selection.projectId}`,
        message: 'Allow sharing for this project or remove it from the draft.',
      });
      continue;
    }
    const { id, title, status, public_summary, metrics, tech_stack, github_url, live_url, created_at } = option;
    projects.push({
      id, title, status, public_summary, metrics, tech_stack, created_at, featured: selection.featured,
      github_url: safePublicLink(github_url), live_url: safePublicLink(live_url),
    });
  }
  const evidenceOptions = new Map(workspace.evidenceOptions.map(option => [option.key, option]));
  const includedProjects = new Set(projects.map(project => project.id));
  const evidence: PortfolioPreview['page']['evidence'] = [];
  for (const key of draft.evidenceKeys) {
    const option = evidenceOptions.get(key);
    if (!option?.eligible || !option.claim || (option.projectId && !includedProjects.has(option.projectId))) {
      issues.push({
        code: 'PORTFOLIO_EVIDENCE_UNAVAILABLE', field: `evidenceKeys.${key}`,
        message: 'Remove this unavailable evidence from the draft before publishing.',
      });
      continue;
    }
    const { kind, title, detail, version } = option.claim;
    evidence.push({ kind, title, detail, version });
  }
  const identity = Object.fromEntries([
    ...Object.keys(textFields).map(key => [key, draft.identity[key as keyof typeof textFields]]),
    ...linkFields.map(key => [key, safePublicLink(draft.identity[key])]),
  ]) as unknown as PortfolioIdentity;
  let photo: PortfolioPageData['profile']['photo'] = null;
  if (draft.photoAssetId) {
    if (workspace.photo?.id === draft.photoAssetId) {
      const { src, width, height } = workspace.photo;
      photo = { src, width, height };
    } else {
      issues.push({ code: 'PORTFOLIO_PHOTO_UNAVAILABLE', field: 'photoAssetId', message: 'Choose an available photo.' });
    }
  }
  return {
    revision: workspace.revision,
    page: {
      profile: { ...identity, username: handle, portfolio_theme: draft.theme, photo },
      projects,
      evidence,
    },
    issues,
    publishToken: null,
  };
}

export async function previewPortfolioWorkspace(owner: string): Promise<PortfolioPreview> {
  const state = await readWorkspaceState(owner);
  const preview = buildPortfolioPreview(state.workspace);
  if (snapshotsEnabled() && state.sourceStamp && !preview.issues.length) {
    const expires = Math.floor(Date.now() / 1000) + 600;
    preview.publishToken = `${expires}.${signPreview(owner, preview, state.sourceStamp, expires).toString('hex')}`;
  }
  return preview;
}

export const snapshotsEnabled = () => process.env.PORTFOLIO_SNAPSHOTS_ENABLED === 'true';

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    const fields = Object.entries(value).sort(([left], [right]) => left.localeCompare(right));
    return Object.fromEntries(fields.map(([key, inner]) => [key, canonical(inner)]));
  }
  return value;
}

function signPreview(owner: string, preview: PortfolioPreview, source: object, expires: number) {
  const secret = process.env.PORTFOLIO_PREVIEW_SECRET;
  if (!secret || secret.length < 32) throw new ApiError(503, 'PORTFOLIO_CONFIGURATION_REQUIRED', 'Portfolio publication needs a preview secret.');
  return createHmac('sha256', secret).update(JSON.stringify(canonical({
    owner, expires, revision: preview.revision, page: preview.page, source,
  }))).digest();
}

const stalePreview = () => new ApiError(409, 'PORTFOLIO_PREVIEW_STALE', 'The preview changed or expired. Review the current draft before publishing.');
const conflict = () => new ApiError(409, 'PORTFOLIO_CONFLICT', 'The portfolio changed. Reload the workspace and try again.');

type PublicationAction = 'publish' | 'unpublish' | 'allow' | 'remove';
const actionFields = { publish: ['publishToken'], unpublish: [], allow: ['projectId'], remove: ['target'] };

function projectIdFrom(value: unknown) {
  if (typeof value !== 'string' || !uuidPattern.test(value)) invalid('projectId', 'Provide a project ID.');
  return value.toLowerCase();
}

export function parsePortfolioAssetId(value: unknown, field = 'photoAssetId') {
  if (typeof value !== 'string' || !uuidPattern.test(value)) invalid(field, 'Provide a UUID.');
  return value.toLowerCase();
}

function removalFrom(value: unknown) {
  const kind = value && typeof value === 'object' && 'kind' in value ? value.kind : null;
  if (kind === 'project') {
    return { kind, projectId: projectIdFrom(record(value, ['kind', 'projectId'], 'target').projectId) };
  }
  if (kind === 'evidence') {
    const { key } = record(value, ['kind', 'key'], 'target');
    if (typeof key !== 'string' || !evidencePattern.test(key)) invalid('target.key', 'Provide an evidence key.');
    return { kind, key };
  }
  if (kind === 'photo') {
    return { kind, assetId: parsePortfolioAssetId(record(value, ['kind', 'assetId'], 'target').assetId) };
  }
  return invalid('target', 'Choose a project, reviewed evidence or photo to remove.');
}

export async function changePortfolioPublication(owner: string, body: unknown, action: PublicationAction) {
  if (!snapshotsEnabled()) throw new ApiError(404, 'NOT_FOUND', 'Portfolio publishing unavailable.');
  const fields = record(body, ['requestId', 'expectedRevision', ...actionFields[action]], 'body');
  const { requestId, expectedRevision } = parseWriteFields(fields);
  const token = action === 'publish' && typeof fields.publishToken === 'string' ? fields.publishToken : '';
  const command = {
    action, expectedRevision,
    ...(action === 'publish' ? { tokenHash: createHash('sha256').update(token).digest('hex') } : {}),
    ...(action === 'allow' ? { projectId: projectIdFrom(fields.projectId) } : {}),
    ...(action === 'remove' ? { target: removalFrom(fields.target) } : {}),
  };
  async function alreadyApplied() {
    const receipt = await supabase.from('portfolio_write_receipts').select('command')
      .eq('user_id', owner).eq('request_id', requestId).maybeSingle();
    if (receipt.error) throw receipt.error;
    if (!receipt.data) return false;
    if (!isDeepStrictEqual(receipt.data.command, command)) throw conflict();
    return true;
  }
  if (await alreadyApplied()) return readPortfolioWorkspace(owner);
  let page: PortfolioPageData | null = null;
  let source = null;
  if (action === 'publish') {
    const parts = /^(\d{1,12})\.([a-f0-9]{64})$/.exec(token);
    if (!parts || Number(parts[1]) <= Date.now() / 1000) throw stalePreview();
    const state = await readWorkspaceState(owner);
    if (state.workspace.revision !== expectedRevision) {
      if (await alreadyApplied()) return readPortfolioWorkspace(owner);
      throw conflict();
    }
    const preview = buildPortfolioPreview(state.workspace);
    if (preview.issues.length || !state.sourceStamp) throw stalePreview();
    const expectedToken = signPreview(owner, preview, state.sourceStamp, Number(parts[1]));
    if (!timingSafeEqual(expectedToken, Buffer.from(parts[2], 'hex'))) throw stalePreview();
    portfolioCanonicalUrl(preview.page.profile.username!);
    page = preview.page;
    source = state.sourceStamp;
  }
  const { error } = await supabase.rpc('portfolio_publish_snapshot', {
    p_user: owner, p_request: requestId, p_expected: expectedRevision, p_command: command, p_source: source, p_page: page,
  });
  if (error?.code === 'PT409') {
    if (error.message === 'PORTFOLIO_PREVIEW_STALE') throw stalePreview();
    if (error.message === 'PORTFOLIO_HANDLE_TAKEN') throw new ApiError(409, 'PORTFOLIO_HANDLE_TAKEN', 'This portfolio address is unavailable.');
    if (error.message === 'PORTFOLIO_LEGACY_ACTIVE') {
      throw new ApiError(409, 'PORTFOLIO_LEGACY_ACTIVE', 'Review and publish the current draft or unpublish the older portfolio before changing its live selections.');
    }
    throw conflict();
  }
  if (error?.code === 'PT400') throw new ApiError(400, 'PORTFOLIO_INVALID_DRAFT', 'The requested content is unavailable.');
  if (error) throw error;
  return readPortfolioWorkspace(owner);
}

export async function lookupPortfolioPublication(handle: string) {
  const { data, error } = await supabase.rpc('portfolio_find_public', { p_handle: handle });
  if (error) {
    if (['PGRST202', '42883'].includes(error.code) && !snapshotsEnabled()) return undefined;
    throw error;
  }
  if (!data) return undefined;
  return data as {
    page: PortfolioPageData | null; owner: string; evidenceKeys: string[] | null; handle: string; photoId: string | null;
  };
}

function effectiveEvidence(page: PortfolioPageData, keys: string[], candidates: PortfolioEvidenceOption[]) {
  const selected = new Set(keys);
  const includedProjects = new Set(page.projects.map(project => project.id));
  const permitted = candidates.filter(candidate => selected.has(candidate.key) && candidate.eligible &&
    (!candidate.projectId || includedProjects.has(candidate.projectId)));
  return page.evidence.filter(claim => permitted.some(candidate => isDeepStrictEqual(candidate.claim, claim)));
}

/** Undefined means the handle still belongs to the legacy reader. Null is a managed 404. */
export async function findPublishedSnapshot(handle: string): Promise<PublishedPortfolio | null | undefined> {
  const publication = await lookupPortfolioPublication(handle);
  if (!publication) return undefined;
  const { page, owner, evidenceKeys, handle: savedHandle, photoId } = publication;
  if (!page) return null;
  const candidates = evidenceKeys?.length ? await showcaseCandidates(owner).catch(() => []) : [];
  const evidence = effectiveEvidence(page, evidenceKeys ?? [], candidates.map(candidate => ({
    ...candidate, eligible: candidate.portfolioEligible,
  })));
  return {
    profile: { ...page.profile, username: savedHandle, photo: publicPhoto(page.profile.photo, photoId, savedHandle) },
    projects: page.projects, evidence, canonicalUrl: portfolioCanonicalUrl(savedHandle),
  };
}
