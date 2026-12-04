import { createHash, randomUUID } from 'node:crypto';
import type { Fixture, LearningState } from '@hailmary/types/src/learning';
import { ApiError } from '../middleware/errorHandler';
import { course } from './course';
import { evaluate } from './evaluate';

const tasks = [...course.lessons.map(l => l.task), course.project];
const fail = (status: number, message: string): never => { throw new ApiError(status, 'LEARNING_REQUEST', message); };
export function initialState(): LearningState {
  return { version: course.version, consent: false, profile: null, studied: [], guided: [], drafts: {}, attempts: [], exposure: {}, active: null, revision: [], events: [], aiCalls: 0, activeSeconds: 0, outsideMinutes: 0 };
}
export function publicContent() {
  const task = (t: typeof course.project) => ({ id: t.id, title: t.title, problem: t.problem, rubric: t.rubric });
  return { version: course.version, fixtures: course.fixtures[0], sources: course.sources,
    lessons: course.lessons.map(l => ({ ...l, guided: { prompt: l.guided.prompt, scaffold: l.guided.scaffold }, task: task(l.task) })), project: task(course.project) };
}
export function freshFixtures(seed: string): Fixture[] {
  const offset = parseInt(createHash('sha256').update(seed).digest('hex').slice(0, 4), 16) + 100;
  return course.fixtures.map(f => ({ customers: f.customers.map(([id, name, city]) => [Number(id) + offset, `${name} ${offset}`, city]), orders: f.orders.map(([id, customer, amount]) => [id + offset, customer + offset, amount]) }));
}
export function publicState(state: LearningState) {
  return { ...state, active: state.active ? { ...state.active, seed: undefined, fixture: freshFixtures(state.active.seed!)[0] } : null };
}
function text(value: unknown, max: number, min = 0): string {
  if (typeof value !== 'string' || value.trim().length < min || value.length > max) return fail(400, `Enter text between ${min} and ${max} characters.`);
  return value;
}
function amount(value: unknown, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) return fail(400, 'Invalid time value.');
  return value;
}
function log(s: LearningState, action: string, detail: string) {
  s.events.push({ time: new Date().toISOString(), action, detail });
  if (s.events.length > 500) s.events.shift();
}
export async function transition(s: LearningState, action: string, b: Record<string, unknown>, local = false) {
  if (action === 'delete') return { state: initialState(), result: { deleted: true } };
  if (action === 'start') {
    if (s.consent) fail(409, 'A learning workspace is already started.');
    if (b.consent !== true || !['beginner', 'upgrader'].includes(String(b.route))) fail(400, 'Choose a route and accept account storage.');
    s.profile = { route: String(b.route), hours: amount(b.hours, 1, 20) }; s.consent = true;
    log(s, 'Learning started', String(b.route)); return { state: s, result: { started: true } };
  }
  if (!s.consent) fail(403, 'Start your learning workspace first.');
  if (s.version !== course.version) fail(409, 'Course version changed. Export your evidence before upgrading.');
  const task = tasks.find(t => t.id === b.taskId);
  const lesson = course.lessons.find(l => l.id === b.lessonId);
  const now = new Date().toISOString();
  let result: unknown = { ok: true };
  switch (action) {
    case 'draft':
      if (!task) fail(400, 'Unknown task.');
      s.drafts[task!.id] = { query: text(b.query, 6000), reasoning: text(b.reasoning, 4000), savedAt: now }; break;
    case 'studied':
      if (!lesson) fail(400, 'Unknown lesson.');
      if (!s.studied.includes(lesson!.id)) s.studied.push(lesson!.id); break;
    case 'guided':
      if (s.active) fail(403, 'Finish the active check first.');
      if (!lesson) fail(400, 'Unknown lesson.');
      result = await evaluate(text(b.query, 6000, 1), lesson!.guided.reference, course.fixtures, local);
      if ((result as { passed?: boolean }).passed && !s.guided.includes(lesson!.id)) s.guided.push(lesson!.id); break;
    case 'checkpoint/start': {
      if (s.active) fail(409, 'Finish the active check first.');
      if (!task) fail(400, 'Unknown task.');
      if (b.revisionId && !s.revision.some(r => r.id === b.revisionId && r.taskId === task!.id)) fail(400, 'Unknown revision.');
      s.active = { taskId: task!.id, seed: randomUUID(), startedAt: now, revisionId: typeof b.revisionId === 'string' ? b.revisionId : null }; break;
    }
    case 'checkpoint/end': s.active = null; break;
    case 'submit': {
      if (!task) fail(400, 'Unknown task.');
      const query = text(b.query, 6000, 6), reasoning = text(b.reasoning, 4000, 12), requestId = text(b.requestId, 80, 8);
      if (!/^[\w-]+$/.test(requestId)) fail(400, 'Invalid submission identifier.');
      const previous = s.attempts.find(a => a.requestId === requestId);
      if (previous) {
        if (previous.taskId !== task!.id || previous.query !== query || previous.reasoning !== reasoning) fail(409, 'Submission identifier reused for different work.');
        return { state: s, result: previous };
      }
      if (s.active && s.active.taskId !== task!.id) fail(403, 'Submit only the active check.');
      if (s.attempts.length >= 200) fail(429, 'Workspace full. Export your records before starting again.');
      const checked = await evaluate(query, task!.reference, s.active ? freshFixtures(s.active.seed!) : course.fixtures, local);
      const revision = s.revision.find(r => r.id === s.active?.revisionId);
      const record = { id: randomUUID(), requestId, taskId: task!.id, version: s.version, query, reasoning, submittedAt: now,
        mode: s.active ? 'platform-help-disabled' : 'practice', assistance: { ...s.exposure[task!.id] }, referencePreviouslyViewed: !!s.exposure[task!.id]?.reference,
        result: checked, evaluator: checked.ok ? 'Restricted SQLite fixture checks' : 'Checker unavailable or query rejected', explanationStatus: 'Human review pending',
        revisionId: revision?.id || null, delayedEligible: !!revision && Date.parse(revision.dueAt) <= Date.now() };
      s.attempts.push(record);
      if (checked.ok && checked.passed && !s.revision.some(r => r.taskId === task!.id)) {
        for (const days of [1, 3, 7, 14, 30]) s.revision.push({ id: randomUUID(), taskId: task!.id, days, dueAt: new Date(Date.now() + days * 86400000).toISOString(), status: 'scheduled' });
      }
      if (checked.passed && record.delayedEligible && revision) revision.status = 'query-checked';
      result = record; break;
    }
    case 'assist': {
      if (s.active) fail(403, 'Platform assistance is disabled during this check.');
      if (!task) fail(400, 'Unknown task.');
      const exposure = s.exposure[task!.id] ||= {};
      const attempted = s.attempts.some(a => a.taskId === task!.id);
      if (b.live === true) fail(503, 'Live AI is not enabled for this learning workspace. Built-in assistance remains available.');
      const l = course.lessons.find(l => l.task.id === task!.id);
      if (b.mode === 'concept') { result = { source: 'HailMary teaching', text: (l?.teach || course.lessons[2].teach).join('\n\n') }; exposure.concept = true; }
      else if (b.mode === 'review') result = { source: 'Rubric self-review; not an evaluation', text: task!.rubric.join('\n') + '\n\nExplain your expected result and one edge case. Query checks do not grade your explanation.' };
      else if (b.mode === 'hint' || b.mode === 'reference') {
        if (!attempted) fail(403, 'Submit your query and reasoning attempt first. Concept help is available anytime.');
        if (b.mode === 'hint') { const index = Math.min(Number(exposure.hints || 0), task!.hints.length - 1); result = { source: 'HailMary hint ladder', text: task!.hints[index] }; exposure.hints = Number(exposure.hints || 0) + 1; }
        else { exposure.reference = true; result = { source: 'Reference: reconstruct independently afterward', text: task!.reference + '\n\nClose this reference, reconstruct your reasoning and query, then try a changed-data check. You can return later.' }; }
      } else fail(400, 'Unknown assistance mode.');
      break;
    }
    case 'revision/defer': {
      const r = s.revision.find(r => r.id === b.id); if (!r) fail(400, 'Unknown revision.');
      r!.dueAt = new Date(Math.max(Date.now(), Date.parse(r!.dueAt)) + 86400000).toISOString(); r!.status = 'deferred'; break;
    }
    case 'time': s.activeSeconds += amount(b.seconds, 0, 35); s.outsideMinutes += amount(b.outside, 0, 1440); break;
    default: fail(404, 'Unknown learning action.');
  }
  if (action !== 'draft' && action !== 'time') log(s, action, String(b.taskId || b.lessonId || ''));
  return { state: s, result };
}
