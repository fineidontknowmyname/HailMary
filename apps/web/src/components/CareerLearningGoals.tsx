import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { CareerLearningRoute } from '@hailmary/types/src/careerLearning';
import type { SkillAlignment } from '@hailmary/types/src/cre';
import { findSkill } from '@hailmary/types/competencies.cjs';
import { api } from '../lib/api';
import { programmeHref } from '../lib/programmes';
import { useAuth } from '../auth/useAuth';

const endpoint='/api/cre/routes';
const skillTitle=(id:string)=>findSkill(id)?.title??id;
const careerEvidenceLabel={supported:'Current reviewed evidence',stale:'Older evidence',unknown:'Evidence unknown','review-pending':'Review or transfer pending'};

export function CreateCareerLearningGoal({skills,source,goalType}:{skills:SkillAlignment[];source:Record<string,unknown>;goalType:string}) {
  const [selected,setSelected]=useState<string[]>([]);
  const [consent,setConsent]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [saved,setSaved]=useState('');
  const request=useRef<{payload:string;id:string}|null>(null);
  async function create(){
    const payload={source,goalType,skillIds:selected},signature=JSON.stringify(payload);
    if(request.current?.payload!==signature)request.current={payload:signature,id:crypto.randomUUID()};
    setBusy(true);setError('');
    try{
      const result=await api.post<{id:string}>(endpoint,{...payload,requestId:request.current.id,consent:true});
      setSaved(result.id);window.dispatchEvent(new Event('career-learning-changed'));
    }catch(e){setError(e instanceof Error?e.message:'Could not save the career learning goal.');}finally{setBusy(false);}
  }
  if(!skills.length)return null;
  return <details className="career-record"><summary>Create linked learning goal</summary>
    <p>Choose up to eight source skills for your personal learning route. Your baseline evidence is recorded when you save. Course Maker will suggest reviewed modules and show gaps in catalogue coverage.</p>
    {error&&<p role="alert">{error}</p>}
    {saved?<p role="status">Career learning goal saved. <Link to={'/learn/build?careerRoute='+saved}>Open linked Course Maker</Link> · <Link to="/path">View in Learning Path</Link></p>:<fieldset disabled={busy}>
      {skills.map(row=><label className="learning-check" key={row.skillId}><input type="checkbox" checked={selected.includes(row.skillId)} disabled={selected.length>=8&&!selected.includes(row.skillId)} onChange={e=>{setSelected(old=>e.target.checked?[...old,row.skillId]:old.filter(id=>id!==row.skillId));setConsent(false);}}/>{skillTitle(row.skillId)} · {careerEvidenceLabel[row.evidence]}</label>)}
      <p>Course scope · {goalType.replaceAll('-',' ')}</p>
      <label className="learning-check"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>I choose these skills and agree to save this private source and learning goal.</label>
      <button disabled={!selected.length||!consent} onClick={()=>void create()}>Save career learning goal</button>
    </fieldset>}
  </details>;
}

export function CareerLearningGoals({manage=false}:{manage?:boolean}){
  const{user}=useAuth();
  return user?<Goals key={user.id} manage={manage}/>:null;
}
function Goals({manage}:{manage:boolean}){
  const [rows,setRows]=useState<CareerLearningRoute[]|null>(null);
  const [archived,setArchived]=useState(false);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [refresh,setRefresh]=useState(0);
  useEffect(()=>{
    let active=true;let controller:AbortController|null=null;
    const load=()=>{
      controller?.abort();const next=new AbortController();controller=next;
      void api.get<CareerLearningRoute[]>(endpoint+'?archived='+archived,{signal:next.signal}).then(data=>{if(active&&!next.signal.aborted){setRows(data);setError('');}})
        .catch(e=>{if(active&&!next.signal.aborted)setError(e.message);});
    };
    load();window.addEventListener('focus',load);window.addEventListener('learning-changed',load);window.addEventListener('career-learning-changed',load);
    return()=>{active=false;controller?.abort();window.removeEventListener('focus',load);window.removeEventListener('learning-changed',load);window.removeEventListener('career-learning-changed',load);};
  },[archived,refresh]);
  async function changeStatus(row:CareerLearningRoute){
    setBusy(true);setError('');
    try{await api.post(endpoint+'/'+row.id+'/status',{status:row.status==='active'?'archived':'active'});window.dispatchEvent(new Event('career-learning-changed'));}
    catch(e){setError(e instanceof Error?e.message:'Could not update the goal.');}finally{setBusy(false);}
  }
  if(!manage&&!rows?.length&&!error)return null;
  return <section id="career-learning-goals" className="reference-panel p-4 my-4" aria-label="Career learning goals">
    <h3 className="text-xl">Career learning goals</h3>
    <div className="flex flex-wrap gap-3 my-3">
      <button className="reference-outline p-2" onClick={()=>setRefresh(v=>v+1)}>Refresh career evidence</button>
      {manage&&<button onClick={()=>{setRows(null);setArchived(v=>!v);}}>{archived?'Show active goals':'Show archived goals'}</button>}
      {!manage&&<Link to="/learn/career#career-learning-goals">Open CareerLens</Link>}
    </div>
    {error&&<p role="alert">{error}</p>}
    {!rows&&!error&&<p role="status">Loading career learning goals…</p>}
    {rows?.length===0&&<p>No {archived?'archived':'active'} career learning goals. <Link to="/learn/career#careerlens">Compare an opportunity or role in CareerLens.</Link></p>}
    {rows?.map(row=><article className="reference-panel p-4 my-3" key={row.id}>
      <div className="learning-section-heading"><h4>{row.snapshot.title}</h4><span className="learning-chip">{row.status}</span></div>
      <p>{row.snapshot.source.kind==='market'?'Historical market sample · '+row.snapshot.source.count+' postings':row.snapshot.source.kind==='opportunity'?'Indexed opportunity snapshot':'Learner-provided role snapshot'} · captured {new Date(row.snapshot.capturedAt).toLocaleDateString()}</p>
      <details><summary>Captured source details</summary>
        {row.snapshot.source.kind==='market'?<p>{row.snapshot.source.segment.cohort} · {row.snapshot.source.segment.region||'all regions'} · {row.snapshot.source.segment.days} days through {row.snapshot.source.segment.asOf} · {row.snapshot.source.algorithmVersion} · dataset <code className="break-all">{row.snapshot.source.datasetId}</code></p>
          :<p>{row.snapshot.source.kind==='opportunity'?'Feed observed '+new Date(row.snapshot.source.observedAt).toLocaleString():'Learner-supplied source'} {row.snapshot.source.url&&<a href={row.snapshot.source.url} target="_blank" rel="noreferrer">Open original source</a>}</p>}
        <p>Each target retains the requirement wording and competency status captured when the goal was saved.</p>
      </details>
      <div className="learning-metric-banner"><strong>{row.progress.filter(p=>p.current==='supported').length}/{row.progress.length} selected skills with current reviewed evidence</strong><span>From your active programmes</span><progress aria-label="Selected skills with reviewed evidence" max={Math.max(1,row.progress.length)} value={row.progress.filter(p=>p.current==='supported').length}/></div>
      {(row.unavailableEvidence>0||row.snapshot.baselineUnavailable>0)&&<p role="status">Some evidence was unavailable at capture or current review. Unknown evidence needs rechecking.</p>}
      <div className="learning-table-scroll"><table className="w-full text-sm"><thead><tr><th>Skill</th><th>At capture</th><th>Current evidence</th><th>Linked course</th></tr></thead><tbody>
      {row.progress.map(p=><tr key={p.skillId}><td>{skillTitle(p.skillId)}</td><td>{careerEvidenceLabel[p.baseline]}</td><td>{careerEvidenceLabel[p.current]}{p.links.map(link=><p key={link.href+link.title}><Link to={link.href}>{link.title}</Link> · {careerEvidenceLabel[link.status]}</p>)}</td><td>{row.plan?careerEvidenceLabel[p.linked]:'No applied course'}</td></tr>)}</tbody></table></div>
      <details className="learning-disclosure"><summary>How evidence is counted</summary><p>Course application, completion and practice are recorded in their existing workflows. Current competency comes from version-matched reviewed work and independent transfer.</p></details>
      <div className="learning-actions flex flex-wrap gap-3">
        {row.status==='active'&&<Link to={'/learn/build?careerRoute='+row.id}>{row.plan?'Review linked course plan':'Prepare linked course in Course Maker'}</Link>}
        {row.plan?.enrollment_id&&<><Link to={programmeHref(row.plan.enrollment_id)}>Continue linked course</Link><Link to={programmeHref(row.plan.enrollment_id)+'&view=evidence'}>Inspect assessment evidence</Link></>}
        {manage&&<button disabled={busy} onClick={()=>void changeStatus(row)}>{row.status==='active'?'Archive goal':'Restore goal'}</button>}
      </div>
    </article>)}
  </section>;
}
