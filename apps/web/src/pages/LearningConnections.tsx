import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { AssessmentAttempt } from '@hailmary/types';
import type { LinkedProject, ProjectBrief, ProjectEvidence, ProjectReview, Remediation } from '@hailmary/types/src/learningConnections';
import type { ProgrammeDefinition } from '@hailmary/types/src/programmes';
import { useAuth } from '../auth/useAuth';
import { api } from '../lib/api';
import { programmeHref, type ProgrammeSummary } from '../lib/programmes';
import { AuthGate } from '../components/ui/AuthGate';
import './LearningStudio.css';

type Catalogue={programme:ProgrammeDefinition;labs:ProjectBrief[];guideLinks:Record<string,string>;mappedSections:string[];limits:string};
type Mine={projects:LinkedProject[];reviews:ProjectReview[];remediations:Remediation[]};
export default function LearningConnections(){const {user}=useAuth();return <Connections key={user?.id??'guest'} signedIn={Boolean(user)}/>;}
function Connections({signedIn}:{signedIn:boolean}){
  const [params]=useSearchParams(),[catalogue,setCatalogue]=useState<Catalogue|null>(null),[mine,setMine]=useState<Mine>({projects:[],reviews:[],remediations:[]}),[enrollments,setEnrollments]=useState<ProgrammeSummary[]>([]),[assessments,setAssessments]=useState<AssessmentAttempt[]>([]);
  const [enrollmentId,setEnrollmentId]=useState(params.get('enrollment')??''),[briefs,setBriefs]=useState<ProjectBrief[]>([]),[taskId,setTaskId]=useState(''),[selected,setSelected]=useState(params.get('project')??''),[consent,setConsent]=useState(false);
  const [error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[reload,setReload]=useState(0);
  const requests=useRef(new Map<string,string>());
  useEffect(()=>{let alive=true;void api.get<Catalogue>('/api/learning-connections/catalogue').then(c=>{if(alive)setCatalogue(c);}).catch(e=>{if(alive)setError(e.message);});return()=>{alive=false;};},[]);
  useEffect(()=>{let alive=true;if(!signedIn)return;void Promise.allSettled([api.get<Mine>('/api/learning-connections/mine'),api.get<ProgrammeSummary[]>('/api/programmes/overview'),api.get<AssessmentAttempt[]>('/api/assessments')]).then(([m,e,a])=>{if(!alive)return;const errors:string[]=[];if(m.status==='fulfilled')setMine(m.value);else errors.push(m.reason.message);if(e.status==='fulfilled')setEnrollments(e.value);else errors.push('Course list: '+e.reason.message);if(a.status==='fulfilled')setAssessments(a.value);else errors.push('Assessments: '+a.reason.message);setError(errors.join(' '));});return()=>{alive=false;};},[signedIn,reload]);
  useEffect(()=>{let alive=true;setBriefs([]);setTaskId('');setConsent(false);if(signedIn&&enrollmentId)void api.get<{briefs:ProjectBrief[]}>('/api/learning-connections/sources/'+enrollmentId).then(r=>{if(alive)setBriefs(r.briefs);}).catch(e=>{if(alive)setError(e.message);});return()=>{alive=false;};},[enrollmentId,signedIn]);
  const perform=async<T,>(action:string,fields:Record<string,unknown>):Promise<T>=>{setBusy(true);setError('');setMessage('');const input=JSON.stringify([action,fields]),requestId=requests.current.get(input)??crypto.randomUUID();requests.current.set(input,requestId);try{const result=await api.post<T>('/api/learning-connections/actions',{action,...fields,requestId,consent:true});requests.current.delete(input);setReload(v=>v+1);window.dispatchEvent(new Event('learning-changed'));return result;}catch(e){setError(e instanceof Error?e.message:'Changes could not be saved. Keep your draft.');throw e;}finally{setBusy(false);}};
  const brief=briefs.find(b=>b.taskId===taskId),project=mine.projects.find(p=>p.project_id===selected);
  return <div className="learning-studio learning-planner"><h1>Practice, labs and course projects</h1><nav className="learning-actions"><Link to="/learn">Learning Studio</Link><Link to="/path">Learning Path</Link><Link to="/incubator">Project Incubator</Link><Link to="/missions">Mission Log</Link></nav>
    <p className="learning-meta">Practise skills and build course projects.</p>{error&&<p role="alert" className="learning-alert">{error} <button onClick={()=>setReload(v=>v+1)}>Retry account data</button></p>}{message&&<p role="status">{message}</p>}
    <section className="learning-panel developer-labs"><div className="learning-section-heading"><h2>Developer labs</h2><span className="learning-chip">Preview</span></div>
      {catalogue?<><p className="learning-meta">Practise with local tools. New enrollment awaits review.</p><div className="lab-list">{catalogue.labs.map(l=><LabCard key={l.taskId} lab={l} guide={catalogue.guideLinks[l.lessonId.replace('lab.','')]}/>)}</div>
      <details className="learner-detail"><summary>About these labs</summary><p>{catalogue.limits}</p><p>Use your own work and synthetic data. Keep secrets and private records out of shared artifacts.</p><p>Human review is required; finishing a lab is not a competency award.</p></details></>:<p role="status">Loading labs…</p>}
    </section>
    {!signedIn?<AuthGate title="Connect your learning and projects" description="Sign in to choose remedial practice and create private course-linked projects."/>:<>
      <section className="learning-panel"><h2>Assessment follow-up</h2><p>Choose practice based on your assessment result.</p>
      {!assessments.length&&<p>No recent assessment results. <Link to="/mock-tests">Open assessments</Link>.</p>}{assessments.filter(a=>a.evidenceType==='server_graded'&&a.attemptId).map(a=><article key={a.id}><h3>{a.variant} · {new Date(a.createdAt).toLocaleDateString()}</h3>{a.sectionBreakdown?.filter(s=>s.score<60).map(s=><div className="learning-panel" key={s.section}><p>{s.section}: {s.correct}/{s.total}</p>{catalogue?.mappedSections.includes(s.section)?<><Link to="/learn">Preview practice</Link><p className="learning-meta">Targeted practice and an independent check. Covers one pattern only.</p><button disabled={busy} onClick={()=>void perform<Remediation>('remediation',{assessmentId:a.attemptId,section:s.section}).then(r=>setMessage(r.enrollment_id?'Remedial route linked to your practice enrollment.':'Remedial choice saved. Content review and publication are required before enrollment.')).catch(()=>{})}>Choose practice</button></>:<p>No mapped practice yet. Explore Learning Path.</p>}</div>)}</article>)}
      {mine.remediations.map(r=><p key={r.id}>{r.section}: {r.enrollment_id?<><Link to={programmeHref(r.enrollment_id,'career.'+r.section,r.practice_task,'attempt')}>Practice</Link> · <Link to={programmeHref(r.enrollment_id,'career.'+r.section,r.fresh_task,'attempt')}>Fresh check</Link></>:'Saved interest; publication review pending.'}</p>)}
      </section>
      <fieldset disabled={busy} className="border-0 p-0 m-0"><section className="learning-panel"><h2>Create a course-linked project</h2><label htmlFor="project-source-course">Active course</label><select id="project-source-course" value={enrollmentId} onChange={e=>setEnrollmentId(e.target.value)}><option value="">Choose a course</option>{enrollments.filter(e=>!e.archived).map(e=><option key={e.enrollmentId} value={e.enrollmentId}>{e.title} · {e.version}</option>)}</select><label htmlFor="project-source-task">Case, capstone or lab</label><select id="project-source-task" value={taskId} onChange={e=>{setTaskId(e.target.value);setConsent(false);}}><option value="">Choose a project brief</option>{briefs.map(b=><option key={b.taskId} value={b.taskId}>{b.title} · {b.taskId}</option>)}</select>{enrollmentId&&!briefs.length&&<p>No eligible case, capstone or project task is available in this pin.</p>}
      {brief&&<><h3>{brief.title}</h3><p>{brief.brief}</p><p>Source: {brief.programmeId} / {brief.version} / {brief.taskVersion}. {brief.sourceStatus}</p><p>{brief.prerequisites}</p><ul>{brief.deliverables.map(d=><li key={d}>{d}</li>)}</ul><p>{brief.constraints.join(' ')}</p><h3>Review criteria</h3><ul>{brief.rubric.map(c=><li key={c}>{c}</li>)}</ul><label className="learning-check"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>I reviewed the brief and want a private Incubator draft. Keep portfolio and resume sharing off.</label><button disabled={!consent} onClick={()=>void perform<LinkedProject>('create-project',{enrollmentId,taskId}).then(p=>{setSelected(p.project_id);setMessage('Private course project created in Incubator. No skill or completion claim was awarded.');}).catch(()=>{})}>Create private course project</button></>}
      </section></fieldset>
      <section className="learning-panel"><h2>Linked project evidence</h2><label htmlFor="linked-project">Project</label><select id="linked-project" disabled={busy} value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Choose a linked project</option>{mine.projects.map(p=><option key={p.project_id} value={p.project_id}>{p.source.title}</option>)}</select>{project&&<ProjectEditor key={project.project_id+':'+project.revision} project={project} reviews={mine.reviews.filter(r=>r.project_id===project.project_id)} busy={busy} save={(state,share)=>perform<LinkedProject>('save-project',{projectId:project.project_id,revision:project.revision,state,share}).then(()=>{setMessage('Evidence version saved. Previous drafts and review outcomes were retained.');})}/>}
      </section>
    </>}
  </div>;
}
function LabCard({lab,guide}:{lab:ProjectBrief;guide?:string}){
  // The career-practice authoring source has explicit Deliver/Constraint labels.
  // Preserve unfamiliar briefs verbatim rather than guessing at their meaning.
  const structured=/^([\s\S]+?) Deliver: ([\s\S]+?)\. Constraint: ([\s\S]+)$/.exec(lab.brief);
  return <details className="lab-card learner-detail">
    <summary>{lab.title}</summary>
    <div className="lab-card-body">
      <p className="lab-purpose">{structured?.[1]??lab.brief}</p>
      <dl className="lab-facts">
        <div><dt>Before you start</dt><dd>{lab.prerequisites}</dd></div>
        {structured&&<><div><dt>What to submit</dt><dd>{structured[2]}</dd></div><div><dt>Safety</dt><dd>{structured[3]}</dd></div></>}
      </dl>
      {guide&&<Link className="reference-outline learner-cta" to={guide}>Open lab guide</Link>}
      <details className="learner-detail"><summary>Review checklist</summary>
        <ul>{lab.rubric.map(r=><li key={r}>{r}</li>)}</ul>
        <p className="learning-meta">Additional deliverables</p><ul>{lab.deliverables.map(d=><li key={d}>{d}</li>)}</ul>
        <p>Keep reproducible setup, expected results, an edge/failure case and redacted evidence.</p>
        <p>{lab.constraints.join(' ')}</p>
      </details>
    </div>
  </details>;
}
function ProjectEditor({project,reviews,busy,save}:{project:LinkedProject;reviews:ProjectReview[];busy:boolean;save:(s:ProjectEvidence,share:boolean)=>Promise<void>}){
  const key='hm-course-project:'+project.user_id+':'+project.project_id;
  const [recovery]=useState<{revision:number;state:ProjectEvidence}|null>(()=>{try{const r=JSON.parse(sessionStorage.getItem(key)??'null');return r&&Number.isSafeInteger(r.revision)&&Array.isArray(r.state?.artifacts)&&['scope','implementation','verification','defense'].every(k=>typeof r.state.milestones?.[k]?.done==='boolean')?r:null;}catch{return null;}});
  const [stale,setStale]=useState(Boolean(recovery&&recovery.revision!==project.revision));
  const [state,setState]=useState(recovery?.revision===project.revision?recovery.state:project.state),[share,setShare]=useState(false),[history,setHistory]=useState<{revision:number;state:ProjectEvidence;created_at:string}[]>([]),[error,setError]=useState('');
  const dirty=JSON.stringify(state)!==JSON.stringify(project.state);
  useEffect(()=>{if(stale)return;try{if(dirty)sessionStorage.setItem(key,JSON.stringify({revision:project.revision,state}));else sessionStorage.removeItem(key);}catch{/* Account saving remains available. */}},[key,project.revision,state,dirty,stale]);
  useEffect(()=>{const warn=(event:BeforeUnloadEvent)=>{if(dirty){event.preventDefault();event.returnValue='';}};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[dirty]);
  return <><h3>{project.source.title}</h3><p>{project.source.brief}</p><p>Pinned source {project.source.version}; evidence revision {project.revision}. {project.shared_revision===project.revision?'This version is shared with course reviewers.':'Private evidence.'}</p><p><Link to="/incubator">Open Incubator to manage status and separately select a public summary or resume entry</Link>. Finished does not mean graded. Project reviews do not automatically award course competency.</p><ul>{project.source.rubric.map(r=><li key={r}>{r}</li>)}</ul>
    {stale&&<p role="alert">An unsaved tab draft belongs to an older evidence revision. <button onClick={()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(recovery,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='course-project-recovery.json';a.click();URL.revokeObjectURL(url);}}>Download recovery copy</button><button onClick={()=>{try{sessionStorage.removeItem(key);}catch{/* Optional recovery. */}setStale(false);}}>Keep the current saved version and discard the older tab draft</button></p>}
    <fieldset disabled={busy||stale}><legend>Private implementation and defense</legend>{Object.entries(state.milestones).map(([key,m])=><div key={key}><label className="learning-check"><input type="checkbox" checked={m.done} onChange={e=>setState({...state,milestones:{...state.milestones,[key]:{...m,done:e.target.checked}}})}/>{key} recorded (self-report)</label><label htmlFor={'milestone-'+key}>{key} evidence notes</label><textarea id={'milestone-'+key} maxLength={4000} value={m.note} onChange={e=>setState({...state,milestones:{...state.milestones,[key]:{...m,note:e.target.value}}})}/></div>)}
    {(['decisions','testEvidence','defense'] as const).map(key=><div key={key}><label htmlFor={'project-'+key}>{key==='decisions'?'Technical decisions':key==='testEvidence'?'Tests, observed results and limitations':'Project defense: choices, trade-offs and failure handling'}</label><textarea id={'project-'+key} maxLength={12000} value={state[key]} onChange={e=>setState({...state,[key]:e.target.value})}/></div>)}
    <h3>Artifact links</h3>{state.artifacts.map((a,i)=><div key={i}><label>Artifact {i+1} label<input maxLength={160} value={a.label} onChange={e=>setState({...state,artifacts:state.artifacts.map((v,j)=>j===i?{...v,label:e.target.value}:v)})}/></label><label>Artifact {i+1} HTTPS link<input type="url" value={a.url} onChange={e=>setState({...state,artifacts:state.artifacts.map((v,j)=>j===i?{...v,url:e.target.value}:v)})}/></label><button onClick={()=>setState({...state,artifacts:state.artifacts.filter((_,j)=>i!==j)})}>Remove artifact {i+1}</button></div>)}<button disabled={state.artifacts.length>=20} onClick={()=>setState({...state,artifacts:[...state.artifacts,{label:'',url:''}]})}>Add artifact link</button>
    <label className="learning-check"><input type="checkbox" checked={share} onChange={e=>setShare(e.target.checked)}/>Share this evidence version, artifact links and defense with authorized course reviewers. My Incubator private notes remain separate.</label><p>Saving without this choice keeps the new version private and revokes access through the review queue. Previously recorded reviews remain in history.</p><button onClick={()=>void save(state,share).then(()=>{try{sessionStorage.removeItem(key);}catch{/* Optional recovery. */}}).catch(()=>{})}>Save evidence version</button></fieldset>
    <h3>Human review history</h3>{!reviews.length&&<p>No project review yet. A configured human reviewer is required; no response time is promised.</p>}{reviews.map(r=><p key={r.id}>Revision {r.revision}: {r.verdict} · {new Date(r.created_at).toLocaleString()}. {r.note}{r.revision!==project.revision?' This decision concerns an earlier artifact version.':''}</p>)}
    <button onClick={()=>void api.get<typeof history>(`/api/learning-connections/projects/${project.project_id}/history`).then(setHistory).catch(e=>setError(e.message))}>Load previous evidence versions</button>{error&&<p role="alert">{error}</p>}{history.map(h=><details key={h.revision}><summary>Evidence revision {h.revision}</summary><pre>{JSON.stringify(h.state,null,2)}</pre></details>)}
  </>;
}
