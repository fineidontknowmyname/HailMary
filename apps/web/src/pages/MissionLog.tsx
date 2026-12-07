import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { api } from '../lib/api';
import { programmeHref, type ProgrammeSummary } from '../lib/programmes';
import ResourceHistory from './ResourceHistory';
import { SharedLearningActions } from '../components/SharedLearningActions';

interface Item { key:string; enrollment_id:string|null; kind:string; subject:string; occurred_at:string; detail:Record<string,unknown> }
export default function MissionLog(){const {user}=useAuth();return <ConnectedLog key={user?.id}/>;}
function ConnectedLog(){
  const [summaries,setSummaries]=useState<ProgrammeSummary[]>([]),[items,setItems]=useState<Item[]>([]),[next,setNext]=useState<string|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),[retry,setRetry]=useState(0);
  useEffect(()=>{let alive=true;setLoading(true);setError('');Promise.all([api.get<ProgrammeSummary[]>('/api/programmes/overview'),api.get<{items:Item[];next:string|null}>('/api/programmes/timeline')]).then(([s,t])=>{if(alive){setSummaries(s);setItems(t.items);setNext(t.next);}}).catch(e=>{if(alive)setError(e.message);}).finally(()=>{if(alive)setLoading(false);});return()=>{alive=false;};},[retry]);
  return <div className="mx-auto max-w-4xl p-4"><h1 className="text-3xl my-6">Mission Log</h1><SharedLearningActions/><p>Activity, submitted attempts, evaluation outcomes and competency are different. This timeline includes failed and unavailable evaluations; it does not certify mastery.</p>
    {loading&&<p role="status">Loading learning evidence…</p>}{error&&<p role="alert">{error} <button className="reference-outline p-2" onClick={()=>setRetry(v=>v+1)}>Retry connected history</button></p>}
    {summaries.map(s=><article className="reference-panel p-4 my-4" key={s.enrollmentId}><h2>{s.title} · {s.version}{s.archived?' · archived':''}</h2><p>{s.studied} lessons marked studied; {s.attempts} submitted attempts; {s.evaluated} tasks evaluated; {s.passed} tasks passed fixture checks; {s.due} follow-ups due. Explanation and independent transfer review pending.</p><p>{s.note}</p><Link to={programmeHref(s.enrollmentId)+'&view=evidence'}>Underlying attempts</Link> · <Link to={programmeHref(s.enrollmentId)+'&view=progress'}>Completion checklist</Link></article>)}
    <h2 className="text-xl my-4">Learning activity and attempt timeline</h2>{!loading&&!error&&!items.length&&<p>No saved learning activity yet.</p>}
    <ol>{items.map(item=>{const outcome=item.detail.result as {ok?:boolean;passed?:boolean;error?:string}|undefined;return <li className="reference-panel p-4 mb-3" key={item.key}><h3>{item.kind} · {item.subject}</h3><p>{item.detail.dateUnknown?'Date not recorded':new Date(item.occurred_at).toLocaleString()}</p>{item.kind==='attempt'&&<p>{outcome?.passed?'Task checks passed':outcome?.ok?'Evaluated; checks did not pass':'Unassessed: evaluation unavailable or query rejected'}. {String(item.detail.explanationStatus??'Review pending')}.</p>}<details><summary>Evidence scope and provenance</summary><pre className="whitespace-pre-wrap break-words">{JSON.stringify(item.detail,null,2)}</pre></details>{item.enrollment_id?<Link to={programmeHref(item.enrollment_id)+'&view=evidence'}>Open programme evidence</Link>:item.kind==='assessment'?<Link to="/mock-tests">Assessment records</Link>:<Link to={`/?study=${encodeURIComponent(item.subject)}`}>Resource context</Link>}</li>;})}</ol>
    {next&&<button disabled={loading} className="reference-outline p-3" onClick={()=>{setLoading(true);void api.get<{items:Item[];next:string|null}>('/api/programmes/timeline?cursor='+encodeURIComponent(next)).then(page=>{setItems(current=>[...current,...page.items]);setNext(page.next);}).catch(e=>setError(e.message)).finally(()=>setLoading(false));}}>Load older activity</button>}
    <details className="mt-6"><summary>Resource completion details and AI feedback actions</summary><ResourceHistory/></details>
  </div>;
}
