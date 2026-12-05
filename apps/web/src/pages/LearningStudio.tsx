import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { BookOpen, ChevronRight, LifeBuoy } from 'lucide-react';
import type { Fixture, LearningContent, LearningLesson, LearningSnapshot, LearningTask, QueryResult } from '@hailmary/types/src/learning';
import { api } from '../lib/api';
import { useAuth } from '../auth/useAuth';
import { AuthGate } from '../components/ui/AuthGate';
import './LearningStudio.css';

type Reply = LearningSnapshot & { result: unknown };
type Draft = { taskId: string; query: string; reasoning: string };
const recoveryKey = (owner: string, taskId: string) => `hailmary:learning-draft:${owner}:${taskId}`;
const message = (e: unknown) => e instanceof Error ? e.message : 'The request could not be completed.';
function Panel({ children }: { children: ReactNode }) { return <section className="learning-panel">{children}</section>; }
function Dataset({ fixture }: { fixture: Fixture }) {
  return <div className="learning-tables">{[{ name: 'customers', columns: ['id', 'name', 'city'], rows: fixture.customers }, { name: 'orders', columns: ['id', 'customer_id', 'amount'], rows: fixture.orders }].map(t => <div key={t.name}><h4>{t.name}</h4><div className="learning-table-scroll"><table><thead><tr>{t.columns.map(c => <th key={c}>{c}</th>)}</tr></thead><tbody>{t.rows.map((row, i) => <tr key={i}>{row.map((v, j) => <td key={j}>{v}</td>)}</tr>)}</tbody></table></div></div>)}</div>;
}
function Result({ result }: { result: QueryResult | null }) {
  if (!result) return null;
  return <div className="learning-result" role="status"><p>{result.ok ? result.passed ? 'Query checks passed on three datasets. Your explanation and independent competency still need review.' : 'The query ran, but its output did not match on all datasets. Review columns, relationships and edge cases.' : result.error}</p>{result.preview && <details><summary>See your output on the first dataset</summary><pre>{JSON.stringify(result.preview, null, 2)}</pre></details>}</div>;
}
export default function LearningStudio() {
  const { user } = useAuth();
  return user ? <Workspace key={user.id} owner={user.id} /> : <div className="learning-studio"><h1>Learning Studio</h1><p>Learn SQL through worked examples, guided practice and independent challenges.</p><AuthGate title="Start your learning workspace" description="Sign in to save your drafts, attempts and revision schedule to your HailMary account." /></div>;
}
function Workspace({ owner }: { owner: string }) {
  const [content, setContent] = useState<LearningContent | null>(null), [snapshot, setSnapshot] = useState<LearningSnapshot | null>(null);
  const [view, setView] = useState('orientation'), [stage, setStage] = useState('learn');
  const [busy, setBusy] = useState(false), [status, setStatus] = useState(''), [error, setError] = useState('');
  const [helpOpen, setHelpOpen] = useState(false), [helpBusy, setHelpBusy] = useState(false), [help, setHelp] = useState('');
  const revision = useRef(0), queue = useRef<Promise<unknown>>(Promise.resolve()), pending = useRef<Draft | null>(null), outstanding = useRef(0), timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined), alive = useRef(true);
  const helpOutput = useRef<HTMLDivElement>(null);
  useEffect(() => {
    alive.current = true;
    Promise.all([api.get<LearningContent>('/api/learning/content'), api.get<LearningSnapshot>('/api/learning/state')]).then(([c, s]) => {
      if (!alive.current) return;
      setContent(c); setSnapshot(s); revision.current = s.revision;
      const requested = new URLSearchParams(window.location.search).get('view');
      if (requested === 'revision' || requested === 'evidence') { setView(requested); return; }
      if (s.state.active) setView(s.state.active.taskId === 'project' ? 'project' : c.lessons.find(l => l.task.id === s.state.active?.taskId)?.id || 'orientation');
      else if (s.state.consent) {
        try {
          const saved = JSON.parse(sessionStorage.getItem(`hailmary:learning-position:${owner}`) || 'null');
          if (saved && ['orientation', 'project', 'revision', 'evidence', 'sources', ...c.lessons.map(l => l.id)].includes(saved.view)) {
            setView(saved.view);
            if (['learn', 'example', 'guided', 'attempt'].includes(saved.stage)) setStage(saved.stage);
          }
        } catch { /* A fresh Day 0 route remains available. */ }
      }
    }).catch(e => { if (alive.current) setError(message(e)); });
    return () => { alive.current = false; clearTimeout(timer.current); };
  }, [owner]);
  const action = useCallback((name: string, payload: object = {}): Promise<Reply> => {
    outstanding.current++;
    const request = queue.current.catch(() => {}).then(async () => {
      if (!alive.current) throw new Error('Learning workspace closed.');
      const reply = await api.post<Reply>('/api/learning/' + name, { revision: revision.current, payload });
      revision.current = reply.revision; if (alive.current) setSnapshot(reply); return reply;
    });
    const tracked = request.finally(() => { outstanding.current--; });
    queue.current = tracked; return tracked;
  }, []);
  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    // Each caller already receives its action failure. A denied hint must not
    // poison later saves, concept help or navigation through the request queue.
    await queue.current.catch(() => {});
    const draft = pending.current;
    if (draft) {
      pending.current = null;
      try {
        await action('draft', draft);
        try {
          const stored = JSON.parse(sessionStorage.getItem(recoveryKey(owner, draft.taskId)) || 'null');
          if (stored?.query === draft.query && stored?.reasoning === draft.reasoning) sessionStorage.removeItem(recoveryKey(owner, draft.taskId));
        } catch { /* Account autosave does not depend on browser storage. */ }
        if (alive.current) setStatus('Draft saved to your account.');
      }
      catch (e) { pending.current ||= draft; throw e; }
    }
  }, [action, owner]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (pending.current || outstanding.current) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn);
  }, []);
  function changed(draft: Draft) {
    try { sessionStorage.setItem(recoveryKey(owner, draft.taskId), JSON.stringify({ ...draft, savedAt: new Date().toISOString() })); } catch { /* The visible unsaved warning remains available. */ }
    pending.current = draft; clearTimeout(timer.current); setStatus('Saving draft…');
    timer.current = setTimeout(() => { void flush().catch(e => { setError(message(e)); setStatus('Draft not saved. Keep this page open and retry.'); }); }, 700);
  }
  async function run(fn: () => Promise<unknown>) { setBusy(true); setError(''); try { await fn(); } catch (e) { setError(message(e)); } finally { setBusy(false); } }
  async function go(next: string) { await flush(); setView(next); setStage('learn'); setHelp(''); setHelpOpen(false); }
  const s = snapshot?.state, lesson = content?.lessons.find(l => l.id === view), task = lesson?.task || (view === 'project' ? content?.project : undefined);
  useEffect(() => {
    if (!s?.consent || s.active) return;
    try { sessionStorage.setItem(`hailmary:learning-position:${owner}`, JSON.stringify({ view, stage })); } catch { /* Account records remain available. */ }
  }, [s?.consent, s?.active, owner, view, stage]);
  useEffect(() => {
    if (!s?.consent) return;
    let last = Date.now();
    const tick = window.setInterval(() => {
      const now = Date.now(), seconds = Math.min(30, Math.round((now - last) / 1000)); last = now;
      if (!document.hidden) void action('time', { seconds, outside: 0 }).catch(() => {});
    }, 30000);
    return () => window.clearInterval(tick);
  }, [s?.consent, action]);
  async function assist(mode: string) {
    if (!task) return;
    setHelpBusy(true); setHelp('Loading assistance…');
    try { await flush(); const reply = await action('assist', { taskId: task.id, mode }); const value = reply.result as { source: string; text: string }; setHelp(value.source + '\n\n' + value.text); }
    catch (e) { setHelp(message(e)); }
    finally { setHelpBusy(false); requestAnimationFrame(() => helpOutput.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })); }
  }
  async function startCheck(taskId: string, revisionId?: string) {
    await flush(); await action('checkpoint/start', { taskId, revisionId });
    setView(taskId === 'project' ? 'project' : content!.lessons.find(l => l.task.id === taskId)!.id); setHelpOpen(false); setHelp('');
  }
  async function exportEvidence() {
    await flush(); const data = await api.get('/api/learning/export'); const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = 'HailMary-learning-evidence.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <div className="learning-studio" aria-busy={busy}>
    <header className="learning-header"><div><span className="learning-eyebrow">INDEPENDENT ENGINEER · SQL FOUNDATION</span><h1>Learning Studio<span>.</span></h1><p>Understand the idea. Try it yourself. Build evidence you can explain.</p></div><BookOpen size={36} aria-hidden="true" /></header>
    {error && <div role="alert" className="learning-alert"><p>{error}</p><button onClick={() => window.location.reload()}>Reload saved workspace</button><button disabled={busy} onClick={() => void run(flush)}>Retry saving draft</button></div>}
    {!content || !snapshot ? <p role="status">{error ? 'Your workspace could not be loaded.' : 'Loading your learning workspace…'}</p> : !s!.consent ? <Panel><h2>Your starting point</h2><p>One focused SQL path, three lessons and a practical mini-project. Your drafts, attempts, assistance use and revision dates will be saved to your account. Unsaved drafts can also be recovered in this browser tab until you close it. This path does not award a certificate.</p><form onSubmit={e => { e.preventDefault(); const data = new FormData(e.currentTarget); void run(async () => { await action('start', { route: data.get('route'), hours: Number(data.get('hours')), consent: data.get('consent') === 'on' }); }); }}><label>Experience<select name="route"><option value="beginner">Beginner — explain from the start</option><option value="upgrader">Experienced — let me choose less guidance</option></select></label><label>Hours available each week<input name="hours" type="number" defaultValue={3} min={1} max={20} required /></label><label className="learning-check"><input type="checkbox" name="consent" required />Save my learning records to my HailMary account. I can export or erase them.</label><button className="learning-primary" disabled={busy}>Start learning <ChevronRight size={16} /></button></form></Panel> : <>
      <div className="learning-progress">{[['Studied', s!.studied.length, 3, 'Teaching marked studied'], ['Attempted', new Set(s!.attempts.map(a => a.taskId)).size, 4, 'Tasks with submitted work'], ['Evaluated', new Set(s!.attempts.filter(a => a.result.ok).map(a => a.taskId)).size, 4, 'Query checked; may include failures'], ['Demonstrated', 0, 4, 'Human review and delayed evidence pending']].map(([label, value, total, note]) => <div key={String(label)}><div><strong>{label}</strong><span>{value}/{total}</span></div><progress value={Number(value)} max={Number(total)} aria-label={String(label)} /><small>{note}</small></div>)}</div>
      <div className="learning-layout"><nav className="learning-course-nav" aria-label="Course sections">{[['orientation', 'Day 0 · Your learning route'], ...content.lessons.map(l => [l.id, l.title]), ['project', 'Build · Independent mini-project'], ['revision', 'Return · Spaced revision'], ['evidence', 'Your learning evidence'], ['sources', 'Resources & coverage']].map(([id, label]) => <button key={id} aria-current={view === id ? 'step' : undefined} disabled={busy || helpBusy || !!s!.active} onClick={() => void run(() => go(id))}>{label}</button>)}</nav>
      <main className="learning-workspace">
        {view === 'orientation' && <Panel><span className="learning-eyebrow">DAY 0</span><h2>A clear route to independent practice</h2><p>Your goal is to retrieve records, connect customers and orders, and explain missing relationships. You will write executable SQL; pseudocode can help you plan.</p><ol><li>Learn the terms and concept.</li><li>Trace a complete worked example.</li><li>Finish guided practice.</li><li>Try a different problem and explain your reasoning.</li><li>Reconstruct after using a reference, then return for fresh-data revision.</li></ol><p>Choose a pace that fits your {s!.profile!.hours} hours per week. You can skip familiar teaching, but familiarity alone does not verify competence.</p><p className="learning-note">Query passes check outputs on a few datasets. Human review, delayed follow-ups and practical defense remain necessary before claiming mastery. Help-disabled checks are not proctored.</p><button className="learning-primary" disabled={busy} onClick={() => void run(() => go(content.lessons[0].id))}>Begin lesson 1 <ChevronRight size={16} /></button></Panel>}
        {task && <>
          <Panel><span className="learning-eyebrow">{s!.active ? 'FRESH-DATA CHECK · PLATFORM HELP DISABLED' : lesson?.objective || 'INDEPENDENT APPLICATION'}</span><h2>{lesson?.title || task.title}</h2>
            {s!.active ? <><p>Use the changed data below. External help cannot be ruled out; a query pass does not certify competency.</p><Dataset fixture={s!.active.fixture!} /></> : lesson ? <>
              <div className="learning-stages" role="group" aria-label="Lesson stages">{[['learn', '1 · Learn'], ['example', '2 · Worked example'], ['guided', '3 · Guided practice'], ['attempt', '4 · Independent attempt']].map(([id, label]) => <button key={id} aria-pressed={stage === id} disabled={busy} onClick={() => void run(async () => { await flush(); setStage(id); })}>{label}</button>)}</div>
              {stage === 'learn' && <><p className="learning-note">{lesson.prerequisites}</p><small>{lesson.estimate}</small>{lesson.teach.map(t => <p key={t}>{t}</p>)}<Dataset fixture={content.fixtures} /><button disabled={busy} onClick={() => void run(async () => { await action('studied', { lessonId: lesson.id }); setStage('example'); })}>Mark studied & see example</button></>}
              {stage === 'example' && <><h3>{lesson.example.problem}</h3><pre>{lesson.example.sql}</pre><ol>{lesson.example.trace.map(t => <li key={t}>{t}</li>)}</ol><p><strong>Verify:</strong> {lesson.example.verify}</p><p><strong>Common mistakes:</strong> {lesson.example.mistakes}</p><p><strong>Trade-off:</strong> {lesson.example.tradeoff}</p><button onClick={() => setStage('guided')}>Try guided practice</button></>}
              {stage === 'guided' && <Guided key={lesson.id} lesson={lesson} busy={busy} check={query => action('guided', { lessonId: lesson.id, query })} run={run} next={() => setStage('attempt')} />}
              {stage !== 'learn' && <Dataset fixture={content.fixtures} />}
              {stage === 'attempt' && <p>Use what you learned to solve the separate task below. Submit both a query and your reasoning.</p>}
            </> : <><p>Combine the three lessons to solve a practical problem and defend your approach.</p><Dataset fixture={content.fixtures} /></>}
          </Panel>
          {(s!.active || !lesson || stage === 'attempt') && <Attempt key={task.id + (s!.active?.startedAt || 'practice')} owner={owner} task={task} initial={s!.drafts[task.id]} busy={busy} changed={changed} submit={async (draft, requestId) => { await flush(); return action('submit', { ...draft, requestId }); }} run={run} />}
          <div className="learning-actions">{s!.active ? <button disabled={busy} onClick={() => void run(async () => { await flush(); await action('checkpoint/end'); setStage('attempt'); })}>Finish check & return to learning</button> : <button disabled={busy} onClick={() => void run(() => startCheck(task.id))}>Try a fresh check without platform help</button>}</div>
        </>}
        {view === 'revision' && <Panel><h2>Return and revise</h2><p>Starter intervals: 1, 3, 7, 14 and 30 days after your first passing query. Early checks remain practice; only due follow-ups can supply delayed evidence. You can defer work without losing it.</p>{!s!.revision.length && <p>No reviews scheduled yet. Reviews begin after a query passes automatic checks.</p>}{s!.revision.map(r => <article className="learning-review" key={r.id}><h3>{r.taskId} · {r.days}-day review</h3><p>Due {new Date(r.dueAt).toLocaleString()} · {r.status}</p><button disabled={busy} onClick={() => void run(() => startCheck(r.taskId, r.id))}>Start follow-up</button><button disabled={busy} onClick={() => void run(() => action('revision/defer', { id: r.id }))}>Defer one day</button></article>)}</Panel>}
        {view === 'sources' && <Panel><h2>Resources and coverage</h2><p>Original HailMary instruction supplies this path. External references supplement it. Provider endorsements and free credentials are not implied.</p>{content.sources.map(resource => <article key={resource.url}><h3><a href={resource.url} target="_blank" rel="noopener noreferrer">{resource.title}</a></h3><p>{resource.mapping}</p><small>{resource.verification}</small><p>{resource.cost}</p><p>{resource.credential}</p></article>)}</Panel>}
        {view === 'evidence' && <Panel><h2>Your work, with context</h2><p>{Math.round(s!.activeSeconds / 60)} approximate active browser minutes; {s!.outsideMinutes} self-reported outside minutes. Time is an estimate, not proof of attention.</p><form onSubmit={e => { e.preventDefault(); const form = e.currentTarget; const outside = Number(new FormData(form).get('outside')); void run(async () => { await action('time', { seconds: 0, outside }); form.reset(); }); }}><label>Additional work outside HailMary (minutes)<input name="outside" type="number" min={0} max={1440} defaultValue={0} required /></label><button disabled={busy}>Record outside time</button></form><p>{s!.attempts.length} attempts. Explanation review is pending; automatic passes are not mastery claims.</p>{[...s!.attempts].reverse().map(a => <details key={a.id}><summary>{a.taskId} · {a.mode} · {a.result.passed ? 'query checks passed' : a.result.ok ? 'query differs' : 'not evaluated'}</summary><pre>{a.query}</pre><p>{a.reasoning}</p><small>{a.submittedAt} · {a.evaluator} · {a.explanationStatus}</small><p>Earlier reference viewed: {a.referencePreviouslyViewed ? 'yes' : 'no'}. Assistance: {JSON.stringify(a.assistance)}. Delayed eligible: {a.delayedEligible ? 'yes' : 'no'}.</p></details>)}<details><summary>Activity history</summary>{[...s!.events].reverse().map((e, i) => <p key={i}>{e.time} · {e.action} · {e.detail}</p>)}</details><div className="learning-actions"><button disabled={busy} onClick={() => void run(exportEvidence)}>Export learning records</button><button disabled={busy} onClick={() => { if (window.confirm('Erase your learning drafts and evidence? Export first if needed.')) void run(async () => { clearTimeout(timer.current); pending.current = null; await action('delete'); try { for (const key of Object.keys(sessionStorage)) if (key.startsWith(`hailmary:learning-draft:${owner}:`) || key.startsWith(`hailmary:submission:${owner}:`) || key === `hailmary:learning-position:${owner}`) sessionStorage.removeItem(key); } catch { /* Browser storage may be disabled. */ } setView('orientation'); }); }}>Erase learning records</button></div></Panel>}
      </main></div>
      {!snapshot.checkerAvailable && <p className="learning-note">Automatic SQL checking is unavailable here. Learning, saved attempts and built-in Assistance remain available; unchecked work receives no correctness credit.</p>}
      {task && !s!.active && <><button className="learning-assistance-button" aria-expanded={helpOpen} aria-controls="learning-assistance" onClick={() => setHelpOpen(!helpOpen)}><LifeBuoy size={20} /> Assistance</button>{helpOpen && <aside id="learning-assistance" className="learning-help" aria-label="Learning assistance"><div className="learning-help-header"><h2>What would help?</h2><button onClick={() => setHelpOpen(false)} aria-label="Close assistance">×</button></div><p>Concept help is always available. Task hints and references unlock after your attempt.</p><div className="learning-help-options">{[['concept', 'Explain a concept / prerequisite'], ['hint', 'Give me a task hint'], ['review', 'Help me review my reasoning'], ['reference', 'View reference & reconstruct']].map(([mode, label]) => <button key={mode} disabled={helpBusy || busy} onClick={() => void assist(mode)}>{label}</button>)}</div><div ref={helpOutput} aria-live="polite" aria-busy={helpBusy} className="learning-help-output">{help}</div><small>Built-in teaching and rubric support. Live AI is not enabled in this integration.</small></aside>}</>}
      <p role="status" className="learning-save-status">{status}</p>
    </>}
  </div>;
}
function Guided({ lesson, busy, check, run, next }: { lesson: LearningLesson; busy: boolean; check: (query: string) => Promise<Reply>; run: (fn: () => Promise<unknown>) => Promise<void>; next: () => void }) {
  const [query, setQuery] = useState(lesson.guided.scaffold), [result, setResult] = useState<QueryResult | null>(null);
  return <><p>{lesson.guided.prompt}</p><label htmlFor="learning-guided">Guided SQL</label><textarea id="learning-guided" spellCheck={false} value={query} maxLength={6000} onChange={e => setQuery(e.target.value)} /><button disabled={busy} onClick={() => void run(async () => { const reply = await check(query); setResult(reply.result as QueryResult); })}>Check guided query</button><Result result={result} /><button onClick={next}>Continue to independent attempt</button></>;
}
function Attempt({ owner, task, initial, busy, changed, submit, run }: { owner: string; task: LearningTask; initial?: { query: string; reasoning: string; savedAt?: string }; busy: boolean; changed: (draft: Draft) => void; submit: (draft: Draft, id: string) => Promise<Reply>; run: (fn: () => Promise<unknown>) => Promise<void> }) {
  const [recovered] = useState(() => {
    try {
      const local = JSON.parse(sessionStorage.getItem(recoveryKey(owner, task.id)) || 'null');
      if (typeof local?.query === 'string' && typeof local?.reasoning === 'string' && Date.parse(local.savedAt) > Date.parse(initial?.savedAt || '1970-01-01')) return local as { query: string; reasoning: string };
    } catch { /* Recover from account storage when browser storage is unavailable. */ }
    return { query: initial?.query || '', reasoning: initial?.reasoning || '' };
  });
  const [query, setQuery] = useState(recovered.query), [reasoning, setReasoning] = useState(recovered.reasoning), [result, setResult] = useState<QueryResult | null>(null);
  const retry = useRef<{ query: string; reasoning: string; id: string } | null>(null);
  return <Panel><h2>{task.title}</h2><p>{task.problem}</p><details><summary>What your answer should demonstrate</summary><ul>{task.rubric.map(r => <li key={r}>{r}</li>)}</ul></details><label htmlFor="learning-query">Your SQL query</label><textarea id="learning-query" spellCheck={false} maxLength={6000} value={query} placeholder="Write your SQL after learning and guided practice." onChange={e => { setQuery(e.target.value); changed({ taskId: task.id, query: e.target.value, reasoning }); }} /><label htmlFor="learning-reasoning">Your reasoning and verification</label><textarea id="learning-reasoning" maxLength={4000} value={reasoning} placeholder="Explain your approach and an edge case you would test." onChange={e => { setReasoning(e.target.value); changed({ taskId: task.id, query, reasoning: e.target.value }); }} /><button className="learning-primary" disabled={busy} onClick={() => void run(async () => {
    // Only a hash and identifier are stored for response-loss retries, not the answer.
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([task.id, query, reasoning]))))).map(x => x.toString(16).padStart(2, '0')).join('');
    const key = `hailmary:submission:${owner}:${hash}`;
    let id = retry.current?.query === query && retry.current.reasoning === reasoning ? retry.current.id : crypto.randomUUID();
    try { id = sessionStorage.getItem(key) || id; sessionStorage.setItem(key, id); } catch { /* In-memory retry remains available. */ }
    retry.current = { query, reasoning, id };
    const reply = await submit({ taskId: task.id, query, reasoning }, id); setResult((reply.result as { result: QueryResult }).result);
    retry.current = null; try { sessionStorage.removeItem(key); } catch { /* Browser storage may be disabled. */ }
  })}>Submit independent attempt</button><Result result={result} /></Panel>;
}
