import type { RequestHandler } from 'express';
import { ApiError } from './errorHandler';

type Rule = (value: unknown) => unknown;
type Field = { rule: Rule; required?: boolean };
type Schema = Record<string, Field>;
const invalid = (message: string): never => { throw new Error(message); };
export const text = (max: number, min = 0): Rule => value =>
  typeof value === 'string' && value.trim().length >= min && value.length <= max
    ? value.trim() : invalid(`Must be text between ${min} and ${max} characters.`);
export const number = (min: number, max: number, integer = true): Rule => value =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max && (!integer || Number.isInteger(value))
    ? value : invalid(`Must be ${integer ? 'an integer' : 'a number'} between ${min} and ${max}.`);
const boolean: Rule = value => typeof value === 'boolean' ? value : invalid('Must be true or false.');
export const uuid: Rule = value => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  ? value : invalid('Must be a UUID.');
const choice = (...values: string[]): Rule => value => typeof value === 'string' && values.includes(value) ? value : invalid(`Choose ${values.join(', ')}.`);
const nullable = (rule: Rule): Rule => value => value === null || value === '' ? null : rule(value);
const array = (rule: Rule, max: number): Rule => value => Array.isArray(value) && value.length <= max
  ? value.map(rule) : invalid(`Must be an array with at most ${max} items.`);
const resourceIds: Rule = value => {
  const ids = array(uuid, 500)(value) as string[];
  if (new Set(ids.map(id => id.toLowerCase())).size !== ids.length) return invalid('Resource IDs must not be duplicated.');
  return ids;
};
export const httpUrl: Rule = value => {
  const raw = text(2048, 1)(value) as string;
  let url: URL;
  try { url = new URL(raw); } catch { return invalid('Enter a valid HTTP or HTTPS URL.'); }
  if (!['http:', 'https:'].includes(url.protocol) || !url.hostname || url.username || url.password) return invalid('Use an HTTP or HTTPS URL without credentials.');
  return url.toString();
};
const reserved = new Set(['api', 'health', 'profile', 'missions', 'path', 'incubator', 'portfolio', 'resume', 'dashboard', 'tutorials', 'contribute', 'aptitude', 'mock-tests', 'update-password', 'login', 'signup', 'admin', 'auth', 'settings', 'assets', 'favicon.ico']);
export const username: Rule = value => {
  const name = (text(30, 3)(value) as string).toLowerCase();
  if (!/^[a-z0-9][a-z0-9_-]*$/.test(name) || reserved.has(name)) return invalid('Use 3–30 letters, numbers, underscores or hyphens; this name may be reserved.');
  return name;
};
const field = (rule: Rule, required = false): Field => ({ rule, required });
export function parseBody(value: unknown, schema: Schema, nonempty = true): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ApiError(400, 'VALIDATION_ERROR', 'Send an object containing the required fields.');
  const body = value as Record<string, unknown>;
  const details: Record<string, string> = Object.create(null);
  const result: Record<string, unknown> = Object.create(null);
  for (const key of Object.keys(body)) if (!Object.prototype.hasOwnProperty.call(schema, key)) details[key] = 'This field is not allowed.';
  for (const [key, definition] of Object.entries(schema)) {
    if (!Object.prototype.hasOwnProperty.call(body, key)) {
      if (definition.required) details[key] = 'This field is required.';
      continue;
    }
    try { result[key] = definition.rule(body[key]); } catch (error) { details[key] = error instanceof Error ? error.message : 'Invalid value.'; }
  }
  if (nonempty && Object.keys(body).length === 0) details.body = 'Provide at least one field.';
  if (Object.keys(details).length) throw new ApiError(400, 'VALIDATION_ERROR', 'Check the highlighted fields.', details);
  return result;
}
const profile: Schema = {
  username: field(nullable(username)), name: field(nullable(text(120))), location: field(nullable(text(200))), bio: field(nullable(text(2000))),
  github_url: field(nullable(httpUrl)), linkedin_url: field(nullable(httpUrl)), twitter_url: field(nullable(httpUrl)),
  reddit_url: field(nullable(httpUrl)), website_url: field(nullable(httpUrl)), leetcode_username: field(nullable(text(100))),
  hackerrank_username: field(nullable(text(100))), weekly_goal_hours: field(number(1, 168)),
  portfolio_theme: field(choice('editorial', 'minimal', 'terminal')), portfolio_published: field(boolean),
};
const project: Schema = {
  title: field(text(200, 1)), status: field(choice('Not Started', 'Ongoing', 'Finished')),
  raw_notes: field(nullable(text(50000))), public_summary: field(nullable(text(10000))), technical_challenges: field(nullable(text(20000))),
  metrics: field(nullable(text(2000))), tech_stack: field(array(text(80, 1), 50)), github_url: field(nullable(httpUrl)), live_url: field(nullable(httpUrl)),
  sync_to_portfolio: field(boolean), sync_to_resume: field(boolean),
};
const path: Schema = { domain: field(text(100, 1)), language: field(text(100)), level: field(choice('beginner', 'intermediate', 'advanced')), goal: field(text(2000)), path_order: field(resourceIds) };
const education: Schema = { institution: field(text(200, 1), true), degree: field(text(200, 1), true), cgpa: field(nullable(text(30))), start_year: field(nullable(text(30))), end_year: field(nullable(text(30))) };
const experience: Schema = { company: field(text(200, 1), true), role: field(text(200, 1), true), raw_notes: field(nullable(text(20000))), start_year: field(nullable(text(30))), end_year: field(nullable(text(30))) };
const assessment: Schema = {
  variant: field(nullable(choice('mock', 'codevita'))), score: field(number(0, 1000), true), totalQuestions: field(number(1, 1000), true),
  timeTakenSeconds: field(number(0, 86400), true), sectionBreakdown: field(array(value => parseBody(value, {
    section: field(text(100, 1), true), total: field(number(1, 1000), true), correct: field(number(0, 1000), true), score: field(number(0, 100, false), true),
  }), 50)),
};
const context: Rule = value => parseBody(value, {
  title: field(text(200, 1), true), description: field(text(20000), true), tags: field(array(text(100, 1), 100), true),
});
const schemas: Record<string, Schema> = {
  'PUT /profile': profile,
  'POST /projects': { ...project, title: field(text(200, 1), true) }, 'PUT /projects/:id': project,
  'POST /education': education, 'POST /experience': experience,
  'POST /resources/contribute': { title: field(text(200, 1), true), description: field(text(10000, 1), true), link: field(httpUrl, true), type: field(choice('course', 'doc', 'video', 'practice', 'project', 'roadmap', 'interview', 'opensource'), true) },
  'POST /sessions/start': { resource_id: field(uuid, true), planned_minutes: field(number(1, 1440), true), request_id: field(uuid, true) },
  'POST /sessions/end': { session_id: field(uuid, true), resource_id: field(uuid), reported_minutes: field(number(0, 1440)), feeling: field(choice('great', 'neutral', 'stuck'), true) },
  'POST /sessions/heartbeat': { session_id: field(uuid, true) },
  'POST /sessions/pause': { session_id: field(uuid, true) },
  'POST /sessions/resume': { session_id: field(uuid, true) },
  'POST /sessions/abandon': { session_id: field(uuid, true) },
  'POST /sessions/ai-tutor': { resource_id: field(uuid, true), resource_title: field(text(200, 1), true), user_message: field(text(1000, 1), true) },
  'POST /assessments': assessment, 'POST /progress': { intelId: field(uuid, true) },
  'POST /paths': { ...path, domain: field(text(100, 1), true) }, 'PUT /paths/:id': path,
  'POST /recommendations/sections': { sections: field(array(text(100, 1), 50), true) },
  'POST /ai/doubt': { intelId: field(uuid, true), question: field(text(1000, 1), true), context: field(context, true), mode: field(choice('tutor', 'debugger')) },
  'POST /ai/challenge': { intelId: field(uuid, true), context: field(context, true) },
  'POST /ai/evaluate': { intelId: field(uuid, true), context: field(context, true), challenge: field(text(10000, 1), true), response: field(text(2000, 1), true) },
};
export const validateUpload = (body: unknown) => parseBody(body, { title: field(text(200, 1), true) });
export const validateRequest: RequestHandler = (req, _res, next) => {
  try {
    const pathname = req.path.replace(/\/+$/, '') || '/';
    const sessionStatus = pathname.match(/^\/sessions\/status\/([^/]+)$/);
    if (sessionStatus) uuid(decodeURIComponent(sessionStatus[1]));
    const match = pathname.match(/^\/(projects|paths|education|experience|progress)\/([^/]+)$/);
    let route = pathname;
    if (match) {
      uuid(decodeURIComponent(match[2]));
      route = `/${match[1]}/:id`;
    }
    const schema = schemas[`${req.method} ${route}`];
    if (schema) {
      if (!req.is('application/json')) throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Send this request as application/json.');
      req.body = parseBody(req.body, schema);
      if (pathname === '/assessments') {
        const body = req.body;
        const sections = body.sectionBreakdown as Array<{ section: string; total: number; correct: number; score: number }> | undefined;
        if (body.score > body.totalQuestions || (sections && (
          new Set(sections.map(section => section.section)).size !== sections.length ||
          sections.some(section => section.correct > section.total || Math.abs(section.score - Math.round(section.correct / section.total * 100)) > 0.01) ||
          sections.reduce((sum, section) => sum + section.total, 0) !== body.totalQuestions ||
          sections.reduce((sum, section) => sum + section.correct, 0) !== body.score
        ))) throw new ApiError(400, 'VALIDATION_ERROR', 'Assessment totals and section scores must agree.');
      }
    }
    next();
  } catch (error) {
    next(error instanceof ApiError ? error : new ApiError(400, 'VALIDATION_ERROR', error instanceof Error ? error.message : 'Invalid request.'));
  }
};
