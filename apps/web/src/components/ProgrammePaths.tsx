import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { SharedLearningActions } from './SharedLearningActions';
import { programmeHref, type ProgrammeSummary, type ProgrammeWorkspace } from '../lib/programmes';
import { findSkill, skills } from '@hailmary/types/competencies.cjs';
import type { LearnerCompetencies } from '@hailmary/types/src/competencies';

export function ProgrammePaths() {
  const [paths,setPaths] = useState<ProgrammeSummary[]>([]),[selected,setSelected] = useState('');
  const [workspace,setWorkspace] = useState<ProgrammeWorkspace | null>(null),[error,setError] = useState(''),[loading,setLoading] = useState(true);
  const [skillId,setSkillId] = useState('');
  const [competencies,setCompetencies] = useState<LearnerCompetencies|null>(null);
  const [competencyError,setCompetencyError] = useState('');
  useEffect(() => { let alive=true; api.get<ProgrammeSummary[]>('/api/programmes/overview').then(rows=>{if(alive){setPaths(rows);setSelected(rows.find(r=>!r.archived)?.enrollmentId ?? '');}}).catch(e=>{if(alive)setError(e.message);}).finally(()=>{if(alive)setLoading(false);});return()=>{alive=false;}; },[]);
  useEffect(()=>{let alive=true;setWorkspace(null);if(selected)api.get<ProgrammeWorkspace>('/api/programmes/'+selected).then(data=>{if(alive){setWorkspace(data);setError('');}}).catch(e=>{if(alive)setError(e.message);});return()=>{alive=false;};},[selected]);
  useEffect(()=>{
    const controller=new AbortController();
    void api.get<LearnerCompetencies>('/api/programmes/competencies',{signal:controller.signal}).then(setCompetencies).catch(reason=>{
      if(!controller.signal.aborted)setCompetencyError(reason instanceof Error?reason.message:'Saved skill evidence is unavailable.');
    });
    return ()=>controller.abort();
  },[]);
  const existing=competencies?.items.filter(row=>row.skillId===skillId&&row.enrollmentId!==selected)??[];
  return <section className="reference-panel p-5 mb-8" aria-label="Programme learning paths">
    <details className="learner-detail"><summary>Your learning shortcuts</summary><SharedLearningActions/></details><div className="course-section-title"><h2 className="text-xl font-semibold">Course roadmap</h2><Link to="/learn">Browse courses</Link></div>
    {loading && <p role="status">Loading programme paths…</p>}{error && <p role="alert">{error}</p>}
    {!loading && !error && !paths.length && <p>You have no enrolled courses yet.</p>}

    {paths.length>0 && <><label htmlFor="programme-path">Programme enrollment</label><select id="programme-path" className="reference-input my-3" value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Choose a programme</option>{paths.map(p=><option key={p.enrollmentId} value={p.enrollmentId}>{p.title} · {p.version}{p.archived?' · archived':''}</option>)}</select></>}
    <section className="mt-4" aria-label="Skill learning route">
      <label htmlFor="programme-target-skill">Find a skill</label>
      <select id="programme-target-skill" className="reference-input my-2" value={skillId} onChange={event=>setSkillId(event.target.value)}>
        <option value="">Choose a skill</option>{skills.map(skill=><option key={skill.id} value={skill.id}>{skill.title}</option>)}
      </select>
      {skillId&&<>
        <h3>{findSkill(skillId)?.title}</h3>
        {workspace?.focus?.filter(row=>row.skillId===skillId).map(row=><article className="my-3" key={row.objectiveId}>
          <h4>{row.objectiveTitle}</h4><p>{row.reason}</p>{row.next&&<Link to={row.next.href}>{row.next.title}</Link>}
        </article>)}
        {!workspace?.focus?.some(row=>row.skillId===skillId)&&<p>No mapped lesson for this skill in the selected course.</p>}
        {competencyError&&<p role="status">{competencyError}</p>}
        {existing.length>0&&<ul className="my-3">{existing.map(row=><li key={row.enrollmentId+':'+row.objectiveId}>
          {row.status==='supported'?'Already supported in saved work':'Available in another programme'} · {row.objectiveTitle} · <Link to={programmeHref(row.enrollmentId)+'&view=focus'}>Open saved skill focus</Link>
        </li>)}</ul>}
        <Link to={'/learn/build?skill='+encodeURIComponent(skillId)}>Find reusable modules and prerequisites</Link>
      </>}
    </section>
    {workspace && <><details className="learner-detail"><summary>Course goal & scope</summary><p>{workspace.enrollment.state.goal}</p><p>{workspace.programme.coverage}</p></details><Link to={programmeHref(selected)+'&view=progress'}>Completion checklist</Link><ol className="course-roadmap">{workspace.programme.placements.map((step,index)=>{
      const lesson=workspace.programme.lessons.find(l=>l.id===step.targetId),task=workspace.programme.tasks.find(t=>t.id===step.targetId);
      const href=step.kind==='external-resource'?`/?study=${encodeURIComponent(step.targetId)}`:programmeHref(selected,lesson?.id ?? task?.lessonId,task?.id,task?'attempt':'learn');
      return <li key={step.id}><span className="roadmap-index">{index+1}</span><div><div className="course-section-title">{task?.locked?<span>{task.title}</span>:<Link to={href}>{lesson?.title ?? task?.title ?? step.targetId}</Link>}<span className="learning-chip">{task?.locked?"Locked":step.requirement}</span></div><details className="learner-detail"><summary>{step.kind==="external-resource"?"Resource":step.kind} details</summary><p>{step.why}</p>{task?.locked&&<p>Awaiting source review or practice interval.</p>}</details></div></li>;
    })}</ol>{workspace.enrollment.state.reviews.length>0&&<p className="mt-4">Review steps: <Link to={programmeHref(selected)+'&view=review'}>Open the retained revision backlog</Link>. These are remedial follow-ups; repeating a task is practice rather than fresh transfer evidence.</p>}</>}
  </section>;
}
