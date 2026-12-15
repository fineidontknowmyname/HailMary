import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { LearningNext, ReviewAction } from '@hailmary/types/src/learningNext';
import { api } from '../lib/api';
import { useAuth } from '../auth/useAuth';

export function SharedLearningActions(){const {user}=useAuth();return user?<Actions key={user.id} owner={user.id}/>:<p><Link to="/learn/planner">Explore courses and plan your learning</Link></p>;}
const visitIds=new Map<string,string>();
function Actions({owner}:{owner:string}){
  const [data,setData]=useState<LearningNext|null>(null),[error,setError]=useState(''),[retry,setRetry]=useState(0),[busy,setBusy]=useState(false);
  const requests=useRef(new Map<string,string>());
  const [previous,setPrevious]=useState<{at:string;studied:number;attempts:number;scope:string}|null>(null);
  const [visitError,setVisitError]=useState('');
  const visitRecorded=useRef(false);
  useEffect(()=>{if(visitRecorded.current)return;visitRecorded.current=true;let alive=true;let requestId=visitIds.get(owner)??crypto.randomUUID();try{const key='hm-account-visit:'+owner;requestId=sessionStorage.getItem(key)??requestId;sessionStorage.setItem(key,requestId);}catch{/* The in-memory visit remains retryable. */}visitIds.set(owner,requestId);void api.post<{previous:typeof previous}>('/api/programmes/visit',{requestId}).then(r=>{if(alive){setPrevious(r.previous);setVisitError('');}}).catch(()=>{if(alive)setVisitError('Account visit comparison is unavailable. Current learning actions remain below.');});return()=>{alive=false;};},[owner]);
  useEffect(()=>{let alive=true;const load=()=>{void api.get<LearningNext>('/api/programmes/next').then(v=>{if(alive){setData(v);setError('');}}).catch(e=>{if(alive)setError(e.message);});};load();window.addEventListener('focus',load);window.addEventListener('learning-changed',load);return()=>{alive=false;window.removeEventListener('focus',load);window.removeEventListener('learning-changed',load);};},[retry]);
  const reviewAction=async(r:ReviewAction,action:string)=>{setBusy(true);setError('');try{const key=`${action}:${r.enrollmentId}:${r.reviewId}:${r.revision}`,requestId=requests.current.get(key)??crypto.randomUUID();requests.current.set(key,requestId);await api.post(`/api/programmes/${r.enrollmentId}/actions`,{revision:r.revision,requestId,action,payload:r.source==='reconstruction'?{taskId:r.taskId}:{reviewId:r.reviewId}});requests.current.delete(key);window.dispatchEvent(new Event('learning-changed'));}catch(e){setError(e instanceof Error?e.message:'Deferral failed. Reload the queue before retrying.');}finally{setBusy(false);}};
  const comparable=previous&&data&&data.progressScope===previous.scope&&data.studied>=previous.studied&&data.attempts>=previous.attempts;
  return <section className="reference-panel learner-dashboard" aria-label="Shared learning next actions">
    <header className="learner-dashboard-header">
      <h2>Your learning</h2>
      <nav aria-label="Learning shortcuts" className="learner-shortcuts">
        <Link to="/learn/planner">Courses & schedule</Link>
        <Link to="/path">Learning Path</Link>
        <Link to="/missions">Mission Log</Link>
        <Link to="/learn/connections">Practice & labs</Link>
        <Link to="/learn/pilot">Learner pilot</Link>
      </nav>
    </header>
    {visitError&&<p className="learner-secondary" role="status">{visitError}</p>}
    {error&&<p role="alert">{error} <button onClick={()=>setRetry(v=>v+1)}>Retry</button></p>}
    {!data&&!error&&<p role="status">Loading your learning…</p>}
    {data&&<>
      <div className="learner-dashboard-grid">
        <article className="learner-tile">
          <h3>Continue learning</h3>
          {data.continue?<><p className="learner-tile-title">{data.continue.title}</p><Link className="reference-primary learner-cta" to={data.continue.href}>Resume course <span aria-hidden="true">→</span></Link>
            {data.reentry&&<div className="learner-inline-links"><Link to={data.reentry.recapHref}>Recap</Link><Link to={data.reentry.practiceHref}>Optional practice</Link></div>}
            <details className="learner-detail"><summary>Resume details</summary><p>{data.continue.why}</p>{data.reentry&&<p>Practice is optional; missing evidence stays unassessed.</p>}</details>
          </>:<><p className="learner-secondary">No active course yet.</p><Link className="reference-outline learner-cta" to="/learn">Explore courses</Link></>}
        </article>
        <article className="learner-tile">
          <h3>Next lesson</h3>
          {data.next?<><p className="learner-tile-title">{data.next.title}</p><Link className="reference-outline learner-cta" to={data.next.href}>Open lesson</Link><details className="learner-detail"><summary>Why this lesson?</summary><p>{data.next.why}</p></details></>:<p className="learner-secondary">No lesson ready. Check your course checklist.</p>}
        </article>
        <article className="learner-tile">
          <h3>Reviews</h3>
          <p className="learner-stat"><strong>{data.dueCount}</strong> due</p>
          {data.deferredByBudget>0&&<p className="learner-secondary">{data.deferredByBudget} outside today's budget</p>}
          {(data.blockedCount??0)>0&&<p className="learner-secondary">{data.blockedCount} need preparation</p>}
          <details className="learner-detail"><summary>Review details</summary>
            <p>15-minute estimated practice blocks. Budget includes practice over the last 24 hours. No overdue penalty or automatic pass.</p>
            {(data.reducedCount??0)>0&&<p>{data.reducedCount} reviews reduced by recent reviewed transfer.</p>}
            {data.mixed&&<p>This batch mixes eligible objectives.</p>}
          </details>
        </article>
        <article className="learner-tile">
          <h3>Progress</h3>
          <div className="learner-stat-pair"><p><strong>{data.studied}</strong><span>Lessons studied</span></p><p><strong>{data.attempts}</strong><span>Attempts submitted</span></p></div>
          {comparable&&(data.studied>previous.studied||data.attempts>previous.attempts)&&<p className="learner-secondary">Since last visit: +{data.studied-previous.studied} lessons · +{data.attempts-previous.attempts} attempts</p>}
          {previous&&!comparable&&<p className="learner-secondary">Active courses changed.</p>}
          <Link className="learner-text-link" to="/missions">View activity →</Link>
        </article>
      </div>
      {data.reviews.length>0&&<section className="learner-review-list"><h3>Review queue</h3>
        <ul>{data.reviews.map(r=><li key={r.enrollmentId+r.reviewId}>
          <Link className="learner-tile-title" to={r.href}>{r.title}</Link>
          <p className="learner-secondary">Due {new Date(r.dueAt).toLocaleString()}</p>
          <div className="learner-inline-links"><button className="reference-outline" disabled={busy} onClick={()=>void reviewAction(r,r.source==='reconstruction'?'reconstruction-defer':'defer')}>Defer one day</button>{r.source!=='reconstruction'&&<button className="reference-outline" disabled={busy} onClick={()=>void reviewAction(r,'review-practised')}>Record practice</button>}</div>
          <details className="learner-detail"><summary>Review notes</summary><p>{r.why} {r.originalDueAt&&r.originalDueAt!==r.dueAt?('Originally due '+new Date(r.originalDueAt).toLocaleString()+'.'):''} Practice is self-reported.</p></details>
        </li>)}</ul>
      </section>}
      {data.warnings.map(w=><p role="status" className="learner-secondary" key={w}>{w}</p>)}
    </>}
  </section>;
}
