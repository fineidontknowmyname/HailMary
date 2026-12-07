import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { SharedLearningActions } from './SharedLearningActions';
import { programmeHref, type ProgrammeSummary, type ProgrammeWorkspace } from '../lib/programmes';

export function ProgrammePaths() {
  const [paths,setPaths] = useState<ProgrammeSummary[]>([]),[selected,setSelected] = useState('');
  const [workspace,setWorkspace] = useState<ProgrammeWorkspace | null>(null),[error,setError] = useState(''),[loading,setLoading] = useState(true);
  useEffect(() => { let alive=true; api.get<ProgrammeSummary[]>('/api/programmes/overview').then(rows=>{if(alive){setPaths(rows);setSelected(rows.find(r=>!r.archived)?.enrollmentId ?? '');}}).catch(e=>{if(alive)setError(e.message);}).finally(()=>{if(alive)setLoading(false);});return()=>{alive=false;}; },[]);
  useEffect(()=>{let alive=true;setWorkspace(null);if(selected)api.get<ProgrammeWorkspace>('/api/programmes/'+selected).then(data=>{if(alive){setWorkspace(data);setError('');}}).catch(e=>{if(alive)setError(e.message);});return()=>{alive=false;};},[selected]);
  return <section className="reference-panel p-5 mb-8" aria-label="Programme learning paths">
    <SharedLearningActions/><h2 className="text-xl">Programme paths</h2><p>Required, optional and remedial activities explain their purpose. Resource-only paths remain below.</p>
    {loading && <p role="status">Loading programme paths…</p>}{error && <p role="alert">{error}</p>}
    {!loading && !error && !paths.length && <p>No programme enrollment yet. Preview the foundation slice before choosing it.</p>}
    <Link to="/learn">Preview programmes</Link>
    {paths.length>0 && <><label htmlFor="programme-path">Programme enrollment</label><select id="programme-path" className="reference-input my-3" value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Choose a programme</option>{paths.map(p=><option key={p.enrollmentId} value={p.enrollmentId}>{p.title} · {p.version}{p.archived?' · archived':''}</option>)}</select></>}
    {workspace && <><p>Goal: {workspace.enrollment.state.goal}. {workspace.programme.coverage}</p><Link to={programmeHref(selected)+'&view=progress'}>Completion checklist</Link><ol className="mt-4 space-y-3">{workspace.programme.placements.map(step=>{
      const lesson=workspace.programme.lessons.find(l=>l.id===step.targetId),task=workspace.programme.tasks.find(t=>t.id===step.targetId);
      const href=step.kind==='external-resource'?`/?study=${encodeURIComponent(step.targetId)}`:programmeHref(selected,lesson?.id ?? task?.lessonId,task?.id,task?'attempt':'learn');
      return <li key={step.id}><Link to={href}>{lesson?.title ?? task?.title ?? step.targetId}</Link><p className="text-sm">{step.requirement} · {step.kind}. {step.why}</p></li>;
    })}</ol>{workspace.enrollment.state.reviews.length>0&&<p className="mt-4">Review steps: <Link to={programmeHref(selected)+'&view=review'}>Open the retained revision backlog</Link>. These are remedial follow-ups; repeating a task is practice rather than fresh transfer evidence.</p>}</>}
  </section>;
}
