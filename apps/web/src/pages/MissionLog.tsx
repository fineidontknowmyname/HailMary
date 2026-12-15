import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { LearnerCompetencies } from '@hailmary/types/src/competencies';
import { useAuth } from '../auth/useAuth';
import { api } from '../lib/api';
import { programmeHref, type ProgrammeSummary } from '../lib/programmes';
import ResourceHistory from './ResourceHistory';
import { SharedLearningActions } from '../components/SharedLearningActions';
import { CareerLearningGoals } from '../components/CareerLearningGoals';

const categories = {
  all:'All events',activity:'Study activity',attempts:'Programme attempts',assessments:'Assessments',reviews:'Human reviews',projects:'Project evidence',
} as const;
type Category = keyof typeof categories;
type Activity = { key:string; enrollment_id:string|null; kind:string; subject:string; occurred_at:string; detail:Record<string,unknown> };
type TimelinePage = { items:Activity[]; next:string|null };
const skillLabels = { unknown:'Evidence needed','review-pending':'Review or independent transfer needed',stale:'Older reviewed evidence',supported:'Supported by current reviewed evidence' };
const message = (error:unknown) => error instanceof Error ? error.message : 'Learning history is unavailable.';

export default function MissionLog() {
  const {user} = useAuth();
  return <ConnectedLog key={user?.id}/>;
}

function ConnectedLog() {
  const [summaries,setSummaries] = useState<ProgrammeSummary[]>([]);
  const [competencies,setCompetencies] = useState<LearnerCompetencies|null>(null);
  const [summaryError,setSummaryError] = useState(''),[evidenceError,setEvidenceError] = useState('');
  const [category,setCategory] = useState<Category>('all'),[programme,setProgramme] = useState('');
  useEffect(()=>{
    const controller = new AbortController();
    const options = {signal:controller.signal};
    void api.get<ProgrammeSummary[]>('/api/programmes/overview',options).then(setSummaries).catch(error=>{
      if(!controller.signal.aborted)setSummaryError(message(error));
    });
    void api.get<LearnerCompetencies>('/api/programmes/competencies',options).then(setCompetencies).catch(error=>{
      if(!controller.signal.aborted)setEvidenceError(message(error));
    });
    return ()=>controller.abort();
  },[]);

  return <div className="mx-auto max-w-5xl p-4">
    <h1 className="text-3xl my-6">Mission Log</h1>
    <details className="learner-detail"><summary>Learning shortcuts & next actions</summary><SharedLearningActions/></details>
    <CareerLearningGoals/>
    <section aria-label="Course progress">
      <h2 className="text-xl my-4">Course progress</h2>
      {summaryError&&<p role="alert">{summaryError}</p>}{!summaryError&&!summaries.length&&<p className="learning-meta">No courses yet. <Link to="/learn">Find a course</Link>.</p>}
      {summaries.map(s=><article className="reference-panel p-4 my-4" key={s.enrollmentId}>
        <div className="learning-section-heading"><h3>{s.title}</h3><span className="learning-chip">{s.archived?'Archived':'Active'}</span></div><p className="learning-meta">Version {s.version}</p>
        <dl className="learning-summary-grid learning-progress-metrics">{[['Lessons studied',s.studied],['Attempts',s.attempts],['Tasks evaluated',s.evaluated],['Checks passed',s.passed],['Reviewed objectives',s.demonstrated],['Follow-ups due',s.due]].map(([label,value])=><div key={String(label)}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        <Link to={programmeHref(s.enrollmentId)+'&view=evidence'}>View attempts</Link> · <Link to={programmeHref(s.enrollmentId)+'&view=progress'}>Course checklist</Link>
      </article>)}
    </section>
    <section className="reference-panel p-4 my-4" aria-label="Private competency evidence">
      <h2 className="text-xl">Competency evidence</h2>
      {evidenceError&&<p role="alert">{evidenceError}</p>}
      {!competencies&&!evidenceError&&<p role="status">Loading competency evidence…</p>}
      {Boolean(competencies?.unavailable)&&<p role="status">Evidence from {competencies?.unavailable} active enrolment(s) is temporarily unavailable.</p>}
      {competencies?.items.length===0&&!competencies.unavailable&&<p>No skill-mapped objectives in your active programmes yet.</p>}
      {competencies?.items.map(row=><details className="my-3" key={`${row.enrollmentId}/${row.objectiveId}@${row.objectiveVersion}`}>
        <summary>{row.skillTitle} · {skillLabels[row.status]}</summary>
        <p>{row.objectiveTitle}</p><p>{row.programmeVersion} · objective version {row.objectiveVersion}</p>
        <Link to={programmeHref(row.enrollmentId)+'&view=evidence'}>Open source evidence</Link>
      </details>)}
    </section>
    <h2 className="text-xl my-4">Recent activity</h2>
    <div className="flex flex-wrap gap-4 mb-4">
      <label>Event type<select className="reference-input" value={category} onChange={event=>setCategory(event.target.value as Category)}>{Object.entries(categories).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
      <label>Programme<select className="reference-input" value={programme} onChange={event=>setProgramme(event.target.value)}><option value="">All programmes and resources</option>{summaries.map(s=><option key={s.enrollmentId} value={s.enrollmentId}>{s.title} · {s.version}</option>)}</select></label>
    </div>
    <Timeline key={category+'|'+programme} category={category} programme={programme}/>
    <details className="mt-6"><summary>Resource history</summary><ResourceHistory/></details>
  </div>;
}

function Timeline({category,programme}:{category:Category;programme:string}) {
  const [items,setItems] = useState<Activity[]>([]),[next,setNext] = useState<string|null>(null);
  const [error,setError] = useState(''),[loading,setLoading] = useState(true),[retry,setRetry] = useState(0);
  const request = useRef<AbortController|null>(null);
  const params = new URLSearchParams({category});
  if(programme)params.set('enrollmentId',programme);
  const query = params.toString();

  useEffect(()=>{
    const controller=new AbortController();
    request.current=controller;
    void api.get<TimelinePage>('/api/programmes/timeline?'+query,{signal:controller.signal}).then(page=>{
      if(!controller.signal.aborted){setItems(page.items);setNext(page.next);}
    }).catch(reason=>{
      if(!controller.signal.aborted)setError(message(reason));
    }).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return ()=>request.current?.abort();
  },[query,retry]);

  async function older() {
    if(!next||loading)return;
    const controller=new AbortController();
    request.current=controller;
    setLoading(true);setError('');
    try {
      const page=await api.get<TimelinePage>('/api/programmes/timeline?'+query+'&cursor='+encodeURIComponent(next),{signal:controller.signal});
      if(!controller.signal.aborted){setItems(current=>[...current,...page.items]);setNext(page.next);}
    } catch(reason){if(!controller.signal.aborted)setError(message(reason));}
    finally {if(!controller.signal.aborted)setLoading(false);}
  }

  return <>
    {loading&&<p role="status">Loading learning activity…</p>}
    {error&&<p role="alert">{error} <button className="reference-outline p-2" onClick={()=>{setLoading(true);setError('');setRetry(value=>value+1);}}>Retry timeline</button></p>}
    {!loading&&!error&&!items.length&&<p>No saved events match these filters.</p>}
    <ol>{items.map(item=><ActivityRow key={item.key} item={item}/>)}</ol>
    {next&&<button disabled={loading} className="reference-outline p-3" onClick={()=>void older()}>Load older activity</button>}
  </>;
}

function ActivityRow({item}:{item:Activity}) {
  const outcome=item.detail.result as {ok?:boolean;passed?:boolean}|undefined;
  return <li className="reference-panel p-4 mb-3">
    <h3>{item.kind} · {item.subject}</h3>
    <p>{item.detail.dateUnknown?'Date not recorded':new Date(item.occurred_at).toLocaleString()}</p>
    {item.kind==='attempt'&&<p>{item.detail.attemptKind==='transfer'?'Fresh transfer · ':item.detail.attemptKind==='reconstruction'?'Unaided reconstruction · ':''}{outcome?.passed?'Task checks passed':outcome?.ok?'Evaluated; checks did not pass':'Unassessed'}.</p>}
    {item.detail.verdict==='supported'&&<p>Human review supports this artifact.</p>}
    {item.detail.verdict==='revise'&&<p>Human review requested revisions.</p>}
    <details><summary>Evidence scope and provenance</summary><pre className="whitespace-pre-wrap break-words">{JSON.stringify(item.detail,null,2)}</pre></details>
    {item.enrollment_id?<Link to={programmeHref(item.enrollment_id)+'&view=evidence'}>Open programme evidence</Link>:item.kind==='assessment'?<Link to="/mock-tests">Assessment records</Link>:<Link to={`/?study=${encodeURIComponent(item.subject)}`}>Resource context</Link>}
  </li>;
}
