import type { Opportunity, OpportunitySource } from '@hailmary/types/src/candidate';
import { skillMentions } from './candidate';

type FeedJob = Omit<Opportunity, 'source_id' | 'company' | 'checked_at' | 'first_seen_at' | 'open' | 'vtu_registered'>;
const maxFeedBytes = 8 * 1024 * 1024;

export function feedUrl(source: Pick<OpportunitySource, 'adapter' | 'board'>) {
  if (!/^[a-zA-Z0-9_-]{1,100}$/.test(source.board)) throw new Error('Invalid board identifier');
  return source.adapter === 'greenhouse'
    ? 'https://boards-api.greenhouse.io/v1/boards/' + source.board + '/jobs?content=true'
    : 'https://api.lever.co/v0/postings/' + source.board + '?mode=json';
}

export function publicHttps(value: unknown): string {
  if (typeof value !== 'string' || value.length > 2048) throw new Error('Enter an HTTPS URL');
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.port || !url.hostname.includes('.') || /^(?:localhost|\d|\[)/i.test(url.hostname)) throw new Error('Enter a public HTTPS URL');
  url.hash = '';
  return url.toString();
}

function plain(value: unknown) {
  return typeof value === 'string' ? value
    .replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
    .replace(/<\/?(?:p|li|br|div|h[1-6])\b[^>]*>/gi, '\n').replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ').replace(/&quot;/gi, '"').replace(/&#39;/gi, "'")
    .slice(0, 25000) : '';
}

export function normalizeFeed(source: Pick<OpportunitySource, 'adapter' | 'board'>, payload: unknown): FeedJob[] {
  const root = payload as { jobs?: unknown; meta?: { total?: number } };
  const rows = source.adapter === 'greenhouse' ? root?.jobs : payload;
  if (!Array.isArray(rows) || rows.length > 1000 ||
    (source.adapter === 'greenhouse' && root.meta?.total !== rows.length)) throw new Error('Feed is incomplete or exceeds the supported size');
  const unique = new Map<string, FeedJob>();
  const urls = new Set<string>();
  for (const item of rows) {
    if (!item || typeof item !== 'object') throw new Error('Invalid feed row');
    const external_id = typeof item.id === 'string' || Number.isSafeInteger(item.id) ? String(item.id) : '';
    const title = plain(source.adapter === 'greenhouse' ? item.title : item.text).trim().slice(0, 200);
    const url = new URL(publicHttps(source.adapter === 'greenhouse' ? item.absolute_url : item.hostedUrl));
    // Only links on the supported provider's hosted job site are available for applying.
    const hosts = source.adapter === 'greenhouse' ? ['boards.greenhouse.io', 'job-boards.greenhouse.io'] : ['jobs.lever.co'];
    const segments = url.pathname.split('/').filter(Boolean);
    const expectedPath = source.adapter === 'greenhouse' ? [source.board, 'jobs', external_id] : [source.board, external_id];
    if (!external_id || external_id.length > 150 || !title || !hosts.includes(url.hostname) ||
      segments.length !== expectedPath.length || segments.some((segment, index) => segment.toLowerCase() !== expectedPath[index].toLowerCase())) throw new Error('Unexpected listing identity or application URL');
    url.pathname = '/' + expectedPath.join('/');
    url.search = '';
    const description = plain(source.adapter === 'greenhouse' ? item.content : item.descriptionPlain || item.description);
    const details = source.adapter === 'lever' && Array.isArray(item.lists) ? item.lists.map((list: { content?: unknown }) => plain(list.content)).join('\n') : '';
    const content = (description + '\n' + details).slice(0, 25000);
    // Capture bounded requirement excerpts and canonical skill mentions without invoking AI.
    const requirements = content.split('\n').map(line => line.trim()).filter(line => /\b(required|requirements?|qualifications?|experience|proficiency|skills?|degree|bachelor|master|must)\b/i.test(line)).slice(0, 12).map(line => line.slice(0, 280));
    const date = source.adapter === 'lever' && typeof item.createdAt === 'number' ? new Date(item.createdAt) : null;
    const kind = /\b(intern(?:ship)?|trainee|co-op)\b/i.test(title) ? 'internship' : 'job';
    const skill_ids = skillMentions(content).map(mention => mention.skillId);
    const technical_relevance = skill_ids.length || /\b(software|developer|programmer|data engineer|data analyst|devops|cybersecurity|cloud engineer|machine learning|technical support|qa engineer|security analyst|systems engineer|IT support)\b/i.test(title) ? 'technical' : 'uncertain';
    const job: FeedJob = { external_id, title, location: plain(item.location?.name ?? item.categories?.location).trim().slice(0, 200), url: url.toString(),
      skill_ids, requirements, kind, technical_relevance,
      posted_at: date && Number.isFinite(date.getTime()) ? date.toISOString() : null };
    if (unique.has(external_id) && unique.get(external_id)?.url !== job.url) throw new Error('Conflicting listing identifiers');
    if (urls.has(job.url)) continue;
    urls.add(job.url);
    unique.set(external_id, job);
  }
  return [...unique.values()];
}

export async function fetchOpportunityFeed(source: OpportunitySource) {
  const response = await fetch(feedUrl(source), { redirect: 'error', signal: AbortSignal.timeout(15000), headers: { Accept: 'application/json' } });
  if (!response.ok || !response.body || !response.headers.get('content-type')?.includes('json')) throw new Error('Feed is unavailable');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let size = 0, body = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxFeedBytes) throw new Error('Feed is too large');
      body += decoder.decode(value, { stream: true });
    }
    body += decoder.decode();
    return normalizeFeed(source, JSON.parse(body));
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
