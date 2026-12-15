import { portfolioHandle, portfolioPath } from '@hailmary/types/pageCatalog.cjs';
import type { ShowcaseClaim } from '@hailmary/types/src/evidenceShowcase';
import type { PublicProfile, PublicProject } from '../components/portfolio-templates/types';
import { ApiError } from './api';

export interface PortfolioResponse {
  profile: PublicProfile;
  projects: PublicProject[];
  evidence?: ShowcaseClaim[];
}
export interface PublicationPreview extends PortfolioResponse { published: boolean }

export function validPortfolioHandle(value: unknown): value is string {
  return typeof value === 'string' && /^[a-z0-9][a-z0-9_-]{2,29}$/i.test(value) && portfolioHandle(portfolioPath(value)) === value;
}

export function assertPortfolioResponse(result: PortfolioResponse, expectedUsername?: string) {
  const textFields = ['name','location','bio','github_url','linkedin_url','twitter_url','reddit_url','website_url','leetcode_username','hackerrank_username','portfolio_theme'] as const;
  if (!result?.profile || !validPortfolioHandle(result.profile.username) ||
    (expectedUsername && result.profile.username.toLowerCase() !== expectedUsername.toLowerCase()) ||
    !textFields.every(key=>result.profile[key] == null || typeof result.profile[key] === 'string') ||
    (result.evidence!==undefined && (!Array.isArray(result.evidence) || !result.evidence.every(c=>c&&['competency','project'].includes(c.kind)&&[c.title,c.detail,c.version].every(v=>typeof v==='string')))) ||
    !Array.isArray(result.projects) || !result.projects.every(project=>project && typeof project.id==='string' && typeof project.title==='string' &&
      typeof project.status==='string' && Array.isArray(project.tech_stack) && project.tech_stack.every(value=>typeof value==='string') &&
      ['public_summary','metrics','github_url','live_url','created_at'].every(key=>project[key as keyof PublicProject]==null||typeof project[key as keyof PublicProject]==='string'))) {
    throw new ApiError('The portfolio service returned an invalid response.',502,'INVALID_RESPONSE',undefined,{retryable:true});
  }
}

// Object property order and unrelated query row order are not publication changes.
const canonical = (value: unknown): unknown => Array.isArray(value) ? value.map(canonical)
  : value && typeof value==='object' ? Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([key,v])=>[key,canonical(v)])) : value;
export const evidenceFingerprint = (claims: ShowcaseClaim[] = []) => JSON.stringify(claims.map(c=>JSON.stringify(canonical(c))).sort());
export function previewFingerprint(preview: PublicationPreview) {
  return JSON.stringify(canonical({published:preview.published,profile:preview.profile,projects:[...preview.projects].sort((a,b)=>a.id.localeCompare(b.id)),evidence:evidenceFingerprint(preview.evidence)}));
}
