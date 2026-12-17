import { portfolioHandle, portfolioPath } from '@hailmary/types/pageCatalog.cjs';
import type { ShowcaseClaim } from '@hailmary/types/src/evidenceShowcase';
import type { PortfolioPageData } from '@hailmary/types/src/portfolio';
import { resolveThemeId, type PublicProfile, type PublicProject } from '../components/portfolio-templates/types';
import { ApiError } from './api';

export interface PortfolioResponse {
  profile: PublicProfile;
  projects: PublicProject[];
  evidence?: ShowcaseClaim[];
  canonicalUrl?: string;
}
export interface PublicationPreview extends PortfolioResponse { published: boolean }

export function validPortfolioHandle(value: unknown): value is string {
  return typeof value === 'string' && /^[a-z0-9][a-z0-9_-]{2,29}$/i.test(value) && portfolioHandle(portfolioPath(value)) === value;
}

export function assertPortfolioResponse(result: PortfolioResponse, expectedUsername?: string) {
  const textFields = ['name','headline','location','bio','github_url','linkedin_url','twitter_url','reddit_url','website_url','leetcode_username','hackerrank_username','portfolio_theme'] as const;
  const photo = result?.profile?.photo;
  if (!result?.profile || !validPortfolioHandle(result.profile.username) ||
    (expectedUsername && result.profile.username.toLowerCase() !== expectedUsername.toLowerCase()) ||
    !textFields.every(key=>result.profile[key] == null || typeof result.profile[key] === 'string') ||
    (photo != null && (!validHttpUrl(photo.src) || ![photo.width, photo.height].every(n => Number.isSafeInteger(n) && n > 0 && n <= 768))) ||
    (result.canonicalUrl !== undefined && (!validHttpUrl(result.canonicalUrl) || new URL(result.canonicalUrl).pathname !== portfolioPath(result.profile.username))) ||
    (result.evidence!==undefined && (!Array.isArray(result.evidence) || !result.evidence.every(c=>c&&['competency','project'].includes(c.kind)&&[c.title,c.detail,c.version].every(v=>typeof v==='string')))) ||
    !Array.isArray(result.projects) || !result.projects.every(project=>project && typeof project.id==='string' && typeof project.title==='string' &&
      (project.status == null || ['Not Started','Ongoing','Finished'].includes(project.status)) &&
      (project.featured === undefined || typeof project.featured === 'boolean') &&
      Array.isArray(project.tech_stack) && project.tech_stack.every(value=>typeof value==='string') &&
      ['public_summary','metrics','github_url','live_url','created_at'].every(key=>project[key as keyof PublicProject]==null||typeof project[key as keyof PublicProject]==='string'))) {
    throw new ApiError('The portfolio service returned an invalid response.',502,'INVALID_RESPONSE',undefined,{retryable:true});
  }
}

function validHttpUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password;
  } catch { return false; }
}

export function portfolioPageData(data: PortfolioResponse): PortfolioPageData {
  return {
    profile: {
      ...data.profile, headline: data.profile.headline ?? null,
      portfolio_theme: resolveThemeId(data.profile.portfolio_theme), photo: data.profile.photo ?? null,
    },
    projects: data.projects.map(project => ({
      ...project, status: project.status ?? 'Not Started', featured: project.featured ?? false,
    })),
    evidence: data.evidence ?? [],
  };
}

// Object property order and unrelated query row order are not publication changes.
const canonical = (value: unknown): unknown => Array.isArray(value) ? value.map(canonical)
  : value && typeof value==='object' ? Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([key,v])=>[key,canonical(v)])) : value;
export const evidenceFingerprint = (claims: ShowcaseClaim[] = []) => JSON.stringify(claims.map(c=>JSON.stringify(canonical(c))).sort());
export function previewFingerprint(preview: PublicationPreview) {
  return JSON.stringify(canonical({published:preview.published,profile:preview.profile,projects:[...preview.projects].sort((a,b)=>a.id.localeCompare(b.id)),evidence:evidenceFingerprint(preview.evidence)}));
}
