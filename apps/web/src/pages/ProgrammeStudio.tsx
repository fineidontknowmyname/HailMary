import { useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { ProgrammeAttempt, ProgrammeDefinition, ProgrammeTask } from '@hailmary/types/src/programmes';
import { findSkill } from '@hailmary/types/competencies.cjs';
import { useAuth } from '../auth/useAuth';
import { ApiError, api } from '../lib/api';
import { programmeHref, type ProgrammeSummary, type ProgrammeWorkspace } from '../lib/programmes';
import { requestIdForRetry, submitAndRefreshHistory } from '../lib/programmeSubmission';
import { preferredProgrammeDraft, programmeDraftConflict, programmeDraftStorageKey, readProgrammeDraftCopy, sameProgrammeDraft } from '../lib/programmeDraftRecovery';
import { AuthGate } from '../components/ui/AuthGate';
import './LearningStudio.css';
import { PublicCurriculum, CurriculumOptions } from '../components/PublicCurriculum';
import { ProgrammeRecords } from '../components/ProgrammeRecords';
import { ProgrammeHandbook } from '../components/ProgrammeHandbook';
import { LearningAttemptReviews } from '../components/LearningAttemptReviews';
import { SharedLearningActions } from '../components/SharedLearningActions';
import { OfflineStudyDownload } from '../components/OfflineStudyDownload';
import { ProgrammeFocusPanel } from '../components/ProgrammeFocusPanel';
import { ProgrammeNotes } from '../components/ProgrammeNotes';
import { StudioCoach } from '../components/StudioCoach';
import { StudioCodeRunner } from '../components/StudioCodeRunner';
import { CourseCover } from '../components/CourseCover';
import { CourseCard } from '../components/CourseCard';
import { coursePresentation, courseCount } from '../lib/coursePresentation';

const errorMessage=(e:unknown)=>e instanceof Error?e.message:'The request could not be completed.';
type Draft={taskId:string;answer:string;reasoning:string;verification?:string;savedAt?:string};
type Reply=Omit<ProgrammeWorkspace,'programme'> & {result:unknown};
export default function ProgrammeStudio(){
  const {user}=useAuth(),{enrollmentId}=useParams(),[params]=useSearchParams();
  const courseKey=params.get('course')+'@'+params.get('version');
  useEffect(()=>{document.querySelector('.app-content-scroll')?.scrollTo({top:0,behavior:'instant'});},[courseKey]);
  return <div className="learning-studio learning-planner">
    {enrollmentId ? user ? <Workspace key={user.id+enrollmentId} owner={user.id} id={enrollmentId}/> : <AuthGate title="Resume your course" description="Sign in to access saved lessons and drafts."/> : <>
      {!params.get('course')&&<><header className="learning-page-header course-section-title"><h1>Learning Studio</h1><Link className="course-top-link" to="/learn/build">Build a course →</Link></header>{user&&<details className="studio-learning-summary learner-detail"><summary>Your learning & reviews</summary><SharedLearningActions/></details>}</>}
      <Catalogue key={user?.id??'guest'}/>
    </>}
  </div>;
}
function courseHref(p:ProgrammeDefinition){return '/learn?'+new URLSearchParams({course:p.id,version:p.version}).toString();}
function Catalogue(){
  const {user}=useAuth(),navigate=useNavigate(),[params]=useSearchParams();
  const [catalog,setCatalog]=useState<ProgrammeDefinition[]>([]),[enrolled,setEnrolled]=useState<ProgrammeSummary[]>([]),[error,setError]=useState(''),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false);
  const [selectedSkill,setSelectedSkill]=useState(''),[search,setSearch]=useState(''),[availability,setAvailability]=useState('all');
  const matches=catalog.filter(p=>p.id===params.get('course')&&(!params.get('version')||p.version===params.get('version')));
  const selected=matches.find(p=>p.publicationStatus==='published')??matches[0];
  const mappedSkills=[...new Set(catalog.flatMap(p=>p.objectives.flatMap(o=>o.skillId?[o.skillId]:[])))].sort();
  const visible=catalog.filter(p=>(!selectedSkill||p.objectives.some(o=>o.skillId===selectedSkill))&&(!search||`${p.title} ${p.summary} ${coursePresentation(p).title} ${coursePresentation(p).description}`.toLowerCase().includes(search.toLowerCase()))&&(availability==='all'||(availability==='published')===(p.publicationStatus==='published')));
  const signedIn=Boolean(user);
  const [catalogError,setCatalogError]=useState(''),[overviewError,setOverviewError]=useState('');
  const [catalogRetry,setCatalogRetry]=useState(0),[overviewRetry,setOverviewRetry]=useState(0),[overviewLoaded,setOverviewLoaded]=useState(false);
  useEffect(()=>{
    const request=new AbortController();
    void api.getPublic<ProgrammeDefinition[]>('/api/programmes/catalog',{signal:request.signal}).then(value=>{
      if(!request.signal.aborted)setCatalog(value);
    }).catch(error=>{
      if(!request.signal.aborted)setCatalogError(errorMessage(error));
    }).finally(()=>{
      if(!request.signal.aborted)setLoading(false);
    });
    return ()=>request.abort();
  },[catalogRetry]);
  useEffect(()=>{
    if(!signedIn)return;
    const request=new AbortController();
    void api.get<ProgrammeSummary[]>('/api/programmes/overview',{signal:request.signal}).then(value=>{
      if(request.signal.aborted)return;
      setEnrolled(value);
      setOverviewLoaded(true);
    }).catch(error=>{
      if(!request.signal.aborted)setOverviewError(errorMessage(error));
    });
    return ()=>request.abort();
  },[signedIn,overviewRetry]);
  const overviewStatus=overviewError?<div className="learning-alert"><p role="alert">Saved courses could not be loaded. {overviewError}</p><button onClick={()=>{setOverviewError('');setOverviewRetry(value=>value+1);}}>Retry saved courses</button></div>:
    signedIn&&!overviewLoaded?<p role="status">Checking saved courses.</p>:null;
  return <>{error&&<p role="alert">{error}</p>}{loading&&<p role="status">Loading courses…</p>}
    {catalogError&&<div className="learning-alert"><p role="alert">Course catalogue could not be loaded. {catalogError}</p><button onClick={()=>{setCatalogError('');setLoading(true);setCatalogRetry(value=>value+1);}}>Retry course catalogue</button></div>}
    {selected?<CourseDetail key={selected.id+'@'+selected.version} programme={selected} signedIn={signedIn} overviewStatus={overviewStatus} busy={busy} enrolled={enrolled} enroll={values=>{setBusy(true);setError('');void api.post<{id:string}>('/api/programmes/enroll',{programmeId:selected.id,version:selected.version,goal:values.get('goal'),experience:values.get('experience'),consent:values.get('consent')==='on'}).then(e=>navigate(programmeHref(e.id))).catch(e=>setError(errorMessage(e))).finally(()=>setBusy(false));}}/>:<>
      {params.get('course')&&!loading&&!catalogError&&<p className="learning-meta" role="status">That course version is not available. Browse the available courses below.</p>}
      {overviewStatus}
      {enrolled.length>0&&<section aria-label="My courses"><div className="course-section-title"><h2>My courses</h2><Link to="/missions">View progress</Link></div><div className="course-discovery-grid saved-course-grid">{enrolled.map(e=><CourseCard key={e.enrollmentId} title={coursePresentation(e).title} description={`${e.studied} lessons studied · ${e.attempts} attempts`} status={e.archived?'Archived':'In progress'} actions={<><Link className="course-card-primary" to={e.resumeHref}>Resume</Link><Link to={programmeHref(e.enrollmentId)+'&view=progress'}>Progress</Link></>}/>)}</div></section>}
      <section aria-label="Explore courses"><div className="course-section-title"><h2>Explore courses</h2><Link to="/learn/planner">All planned courses →</Link></div>
        <div className="course-discovery-toolbar">
          <div><label htmlFor="studio-search">Search courses</label><input id="studio-search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search by topic"/></div>
          <div><label htmlFor="studio-availability">Availability</label><select id="studio-availability" value={availability} onChange={e=>setAvailability(e.target.value)}><option value="all">All courses</option><option value="published">Open for enrollment</option><option value="preview">Preview only</option></select></div>
          {mappedSkills.length>0&&<div><label htmlFor="catalogue-skill">Skill</label><select id="catalogue-skill" value={selectedSkill} onChange={event=>setSelectedSkill(event.target.value)}><option value="">All skills</option>{mappedSkills.map(id=><option value={id} key={id}>{findSkill(id)?.title??id}</option>)}</select></div>}
        </div>
        {!visible.length&&!loading&&!catalogError&&<p>{catalog.length?'No matching courses.':'No courses are available yet.'}</p>}
        <div className="course-discovery-grid">{visible.map(p=><CourseCard key={p.id+p.version} title={coursePresentation(p).title} subject={p.id+' '+p.title} description={coursePresentation(p).description} status={p.publicationStatus==='published'?'Open for enrollment':'Preview only'} metadata={[courseCount(p.modules.length,"module"),courseCount(p.lessons.length,"lesson")]} actions={<Link className="course-card-primary" to={courseHref(p)}>View course →</Link>}/>)}</div>
      </section>
      <details className="learner-detail"><summary>Course versions & archive</summary><p>Draft courses cannot enroll new learners. Your existing work is retained.</p><Link to="/learn/sql-legacy">Original SQL workspace and export</Link></details>
    </>}
  </>;
}
function CourseDetail({programme:p,signedIn,overviewStatus,busy,enrolled,enroll}:{programme:ProgrammeDefinition;signedIn:boolean;overviewStatus:ReactNode;busy:boolean;enrolled:ProgrammeSummary[];enroll:(values:FormData)=>void}){
  const [enrollmentOpen,setEnrollmentOpen]=useState(false);
  const saved=enrolled.find(e=>e.programmeId===p.id&&e.version===p.version&&!e.archived);
  const skillTitles=[...new Set(p.objectives.flatMap(o=>o.skillId?[findSkill(o.skillId)?.title].filter(Boolean):[]))];
  return <><Link className="course-back-link" to="/learn">← All courses</Link>
    <header className="course-detail-hero"><div><span className="learning-chip">{p.publicationStatus==='published'?'Open for enrollment':'Preview only'}</span><h1>{coursePresentation(p).title}</h1><p>{coursePresentation(p).description}</p><ul className="learner-meta-tags"><li>{courseCount(p.modules.length,"module")}</li><li>{courseCount(p.lessons.length,"lesson")}</li><li>{courseCount(p.tasks.length,"task")}</li></ul>
      {saved&&<Link className="reference-primary learner-cta mt-4" to={saved.resumeHref}>Resume course →</Link>}
      {!saved&&!overviewStatus&&p.publicationStatus==='published'&&<button className="learning-primary mt-4" onClick={()=>{setEnrollmentOpen(true);requestAnimationFrame(()=>document.getElementById('course-enrollment')?.scrollIntoView({block:'center'}));}}>{signedIn?'Enroll in course':'Sign in to enroll'}</button>}
      {p.publicationStatus!=='published'&&<p className="learning-meta">Enrollment opens after content review.</p>}
    </div><CourseCover subject={p.id+' '+p.title}/></header>
    <div className="course-detail-layout">
      <section className="learning-panel"><h2>Course content</h2><p className="learning-meta">Explore lessons and try ungraded practice.</p><PublicCurriculum programme={p} initialOpen/>
        <details className="learner-detail"><summary>Syllabus ({p.modules.length} modules)</summary><ol className="course-syllabus">{p.modules.map((m,i)=><li key={m.id}><strong>Module {i+1} · {m.title}</strong><ul>{p.lessons.filter(l=>l.objectiveIds.some(id=>m.objectiveIds.includes(id))).map(l=><li key={l.id}>{l.title} <small>{l.minutes} min est.</small></li>)}</ul></li>)}</ol></details>
        <details className="learner-detail"><summary>Learning outcomes ({p.objectives.length})</summary><ul>{p.objectives.map(o=><li key={o.id}>{o.text}{!o.required?' (optional)':''}</li>)}</ul></details>
        {skillTitles.length>0&&<><h3>Skills covered</h3><ul className="learner-meta-tags">{skillTitles.map(title=><li key={title}>{title}</li>)}</ul></>}
      </section>
      <aside className="learning-panel"><h2>Course at a glance</h2><dl className="course-facts"><div><dt>Tools</dt><dd>{p.tools}</dd></div><div><dt>Workload estimate</dt><dd>{p.workload}</dd></div></dl>
        {overviewStatus??(saved?<Link className="reference-primary learner-cta" to={saved.resumeHref}>Resume course</Link>:p.publicationStatus!=='published'?<p className="learning-meta">Preview available · enrollment pending</p>:signedIn?<details id="course-enrollment" className="learner-detail enrollment-preview" open={enrollmentOpen} onToggle={e=>setEnrollmentOpen(e.currentTarget.open)}><summary>Enroll in course</summary><form onSubmit={e=>{e.preventDefault();enroll(new FormData(e.currentTarget));}}>
          <label>Your goal<input className="reference-input" name="goal" required maxLength={1000} defaultValue="Build and explain small reliable programs"/></label><label>Starting level<select name="experience"><option value="beginner">Beginner</option><option value="upgrader">Experienced — less guidance</option></select></label><label className="learning-check"><input type="checkbox" name="consent" required/>Save private drafts and evidence to my account. I understand the course limits.</label><button className="learning-primary" disabled={busy}>Enroll</button>
        </form></details>:<div id="course-enrollment"><AuthGate title="Enroll in this course" description="Sign in to save your progress."/></div>)}
        <details className="learner-detail"><summary>Coverage, review & version</summary><p>{p.title}</p><p>{p.summary}</p><p>{p.coverage}</p><p>{p.reviewStatus}</p><p>Version {p.version}. Work remains pinned to this version; new versions retain earlier records separately.</p>{p.supersedes&&<p>Update from {p.supersedes}: {p.change??'substantial'} changes.</p>}
          {p.coverageAudit&&<p>{p.coverageAudit.originalLessons} original lessons · {p.coverageAudit.originalTasks} original tasks · {p.coverageAudit.mixedTasks} mixed problems · {p.coverageAudit.workedAdditions} worked additions. {p.coverageAudit.sourceAdaptedOriginalLessons} lessons need depth/preparation expansion.</p>}
          <p>No course-completion credential or employment outcome is promised.</p>
        </details>
      </aside>
    </div></>;
}
function Workspace({owner,id}:{owner:string;id:string}){
  const navigate=useNavigate(),{lessonId,taskId}=useParams(),[params]=useSearchParams();
  const [data,setData]=useState<ProgrammeWorkspace|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[status,setStatus]=useState('');
  const [attempts,setAttempts]=useState<ProgrammeAttempt[]>([]),[next,setNext]=useState<number|null>(null),[helpOpen,setHelpOpen]=useState(false),[help,setHelp]=useState('');
  const revision=useRef(0),queue=useRef<Promise<unknown>>(Promise.resolve()),pending=useRef<Draft|null>(null),timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined),alive=useRef(true),requests=useRef(new Map<string,string>()),outstanding=useRef(0);
  const [draftConflict,setDraftConflict]=useState<{taskId:string;local:Draft;account:Draft}|null>(null);
  const load=useCallback(async()=>{const value=await api.get<ProgrammeWorkspace>('/api/programmes/'+id);if(alive.current){revision.current=value.enrollment.revision;setData(value);}return value;},[id]);
  const [historyError,setHistoryError]=useState<{message:string;before?:number}|null>(null);
  const [historyLoading,setHistoryLoading]=useState(true);
  const historyRequest=useRef<AbortController|null>(null);
  const loadAttempts=useCallback(async(before?:number)=>{
    historyRequest.current?.abort();
    const request=new AbortController();
    historyRequest.current=request;
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const page=await api.get<{items:ProgrammeAttempt[];next:number|null}>(
        '/api/programmes/'+id+'/attempts'+(before===undefined?'':'?before='+before),{signal:request.signal});
      if(!request.signal.aborted){
        setAttempts(current=>before===undefined?page.items:[...current,...page.items]);
        setNext(page.next);
      }
    } catch(error) {
      if(!request.signal.aborted)setHistoryError({message:errorMessage(error),before});
    } finally {
      if(!request.signal.aborted)setHistoryLoading(false);
    }
  },[id]);
  useEffect(()=>{
    alive.current=true;
    void load().catch(error=>{if(alive.current)setError(errorMessage(error));});
    void loadAttempts();
    return ()=>{alive.current=false;historyRequest.current?.abort();clearTimeout(timer.current);};
  },[load,loadAttempts]);
  const action=useCallback((name:string,payload:object={})=>{
    outstanding.current++;
    const work=queue.current.catch(()=>{}).then(async()=>{
      if(!alive.current)throw Error('Workspace closed. Your browser recovery draft is retained.');
      const raw=JSON.stringify([name,payload]);const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw)))).map(v=>v.toString(16).padStart(2,'0')).join('');
      const key=`hm:programme-request:${owner}:${id}:${hash}`,requestId=requestIdForRetry(key,requests.current.get(hash),()=>crypto.randomUUID(),()=>sessionStorage);requests.current.set(hash,requestId);
      const reply=await api.post<Reply>(`/api/programmes/${id}/actions`,{revision:revision.current,requestId,action:name,payload});
      requests.current.delete(hash);try{sessionStorage.removeItem(key);}catch{/* Optional tab recovery. */}
      if(alive.current){window.dispatchEvent(new Event('learning-changed'));revision.current=reply.enrollment.revision;setData(current=>current?{...current,...reply}:current);}return reply;
    });
    const tracked=work.finally(()=>{outstanding.current--;});queue.current=tracked;return tracked;
  },[id,owner]);
  const locationStage=params.get('stage') ?? 'learn';
  const loadedId=data?.enrollment.id;
  const lockedTask=Boolean(data?.programme.tasks.find(t=>t.id===taskId&&t.lessonId===lessonId)?.locked);
  useEffect(()=>{
    if(!loadedId||!lessonId||lockedTask||data?.enrollment.archived_at)return;
    if(!data?.programme.lessons.some(l=>l.id===lessonId)||!['learn','example','guided','attempt'].includes(locationStage))return;
    if(taskId&&!data.programme.tasks.some(t=>t.id===taskId&&t.lessonId===lessonId))return;
    const saved=data.enrollment.state.resume;
    if(saved?.lessonId===lessonId&&saved.taskId===(taskId??null)&&saved.stage===locationStage)return;
    void action('position',{lessonId,taskId,stage:locationStage}).catch(e=>{if(alive.current)setError(errorMessage(e));});
    // Persist a newly opened stable route once; subsequent revisions are action results.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[loadedId,lessonId,taskId,locationStage,lockedTask,action]);
  const clearRecoveryCopy=useCallback((draft:Draft)=>{try{const key=programmeDraftStorageKey(owner,id,draft.taskId),stored=readProgrammeDraftCopy(sessionStorage,key,draft.taskId);if(stored&&sameProgrammeDraft(stored,draft))sessionStorage.removeItem(key);}catch{/* Optional recovery. */}},[id,owner]);
  const flush=useCallback(async()=>{clearTimeout(timer.current);await queue.current.catch(()=>{});if(draftConflict)throw new Error('Choose which draft to keep before continuing.');const draft=pending.current;if(!draft)return;pending.current=null;try{
    try{await action('draft',draft);}catch(error){
      if(!(error instanceof ApiError&&error.status===409))throw error;
      const latest=await load(),saved=latest.enrollment.state.drafts[draft.taskId],account=saved?{...saved,taskId:draft.taskId}:undefined;
      if(account&&!sameProgrammeDraft(draft,account)){if(alive.current)setDraftConflict({taskId:draft.taskId,local:draft,account});throw error;}
      await action('draft',draft);
    }
    if(alive.current)setStatus('Draft saved to your account.');
    clearRecoveryCopy(draft);
  }catch(e){pending.current??=draft;throw e;}},[action,clearRecoveryCopy,draftConflict,load]);
  useEffect(()=>{const warn=(e:BeforeUnloadEvent)=>{if(pending.current||outstanding.current){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[]);
  const run=async(fn:()=>Promise<unknown>)=>{setBusy(true);setError('');try{await fn();}catch(e){setError(errorMessage(e));}finally{if(alive.current)setBusy(false);}};
  if(!data)return <><p role="status">{error?'Saved programme unavailable.':'Loading saved programme…'}</p>{error&&<p role="alert">{error}</p>}</>;
  const {programme:p,enrollment:e}=data,stage=['learn','example','guided','attempt'].includes(params.get('stage')??'')?params.get('stage')!:'learn';
  const lesson=p.lessons.find(l=>l.id===lessonId),task=p.tasks.find(t=>t.id===taskId&&t.lessonId===lessonId),view=params.get('view');
  const activeTask=stage==='attempt'?task:undefined;
  const go=async(nextLesson:string,nextStage='learn',nextTask?:string)=>{await flush();if(!e.archived_at)await action('position',{lessonId:nextLesson,taskId:nextTask,stage:nextStage});navigate(programmeHref(id,nextLesson,nextTask,nextStage));setHelp('');setHelpOpen(false);};
  const changed=(draft:Draft)=>{const value={...draft,savedAt:new Date().toISOString()};pending.current=draft;setStatus('Saving draft…');try{sessionStorage.setItem(programmeDraftStorageKey(owner,id,draft.taskId),JSON.stringify(value));}catch{/* Account autosave still works. */}clearTimeout(timer.current);timer.current=setTimeout(()=>{void flush().catch(e=>{setError(errorMessage(e));setStatus('Draft not saved. Keep your input and retry.');});},700);};
  const resolveDraftConflict=(choice:'account'|'recovery',draft:Draft)=>{clearTimeout(timer.current);setDraftConflict(null);setError('');if(choice==='account'){pending.current=null;clearRecoveryCopy(draft);setStatus('Kept the saved account draft; the conflicting browser copy was discarded by your choice.');return;}changed(draft);};
  const activeReconstruction=Object.entries(e.state.reconstruction??{}).find(([, record])=>record.status==='active');
  const controlled=Boolean(activeReconstruction || (stage==='attempt'&&(task?.policy==='controlled'||task?.transferFor)));
  const resume=e.state.resume;
  const resumeLesson=p.lessons.find(item=>item.id===resume?.lessonId);
  const resumeTask=p.tasks.find(item=>item.id===resume?.taskId&&item.lessonId===resumeLesson?.id);
  const protectedResume=resume?.stage==='attempt'&&(resumeTask?.policy==='controlled'||resumeTask?.transferFor);
  const resumeStage=resume?.stage==='attempt'?'Task attempt':resume?.stage==='guided'?'Guided practice':resume?.stage==='example'?'Worked example':'Lesson';
  const practiceTools=Boolean(lesson&&!controlled&&!e.archived_at&&!data.courseStatus?.paused);
  const coachAvailable=Boolean(data.studioLiveAi&&!data.courseStatus?.checks.some(check=>check.required&&(!activeTask||check.taskIds?.includes(activeTask.id))));
  const goToView=(event:MouseEvent<HTMLAnchorElement>,name:string)=>{
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    void run(async()=>{await flush();navigate(programmeHref(id)+'&view='+name);});
  };
  const viewLink=(name:string,title:string)=><Link to={programmeHref(id)+'&view='+name} onClick={event=>goToView(event,name)} aria-current={!lesson&&view===name?'page':undefined}>{title}</Link>;
  return <>
    <header className="learning-workspace-heading"><Link className="course-back-link" to="/learn">← My courses</Link><div className="course-section-title"><h1>{p.title}</h1><span className="learning-chip">{e.archived_at?'Archived':'In progress'}</span></div>
      <details className="learner-detail"><summary>Course goal & details</summary><p><strong>Your goal:</strong> {e.state.goal}</p><p>{p.coverage}</p><p>{p.reviewStatus}</p><p className="learning-meta">Pinned version {e.version}</p>{p.teachingCorrections?.map(c=><p className="learning-meta" key={c.correctionAssetId}>Teaching corrected in {c.version} on {c.reviewedAt}. Assessment and rubric identities and earlier work remain pinned to {c.originalVersion}; no new competency credit was awarded.</p>)}</details>
    </header>
    {error&&!draftConflict&&<div role="alert" className="learning-alert"><p>{error}</p><p>Your form remains here. Reload saved state to compare account work before explicitly retrying.</p><button disabled={busy} onClick={()=>void run(load)}>Reload saved state</button><button disabled={busy} onClick={()=>void run(flush)}>Retry saving draft</button></div>}
    {historyError&&(view==='evidence'||stage==='attempt')&&<div className="learning-alert"><p role="alert">Attempt history could not be loaded. {historyError.message}</p><button onClick={()=>void loadAttempts(historyError.before)}>Retry attempt history</button></div>}
    {data.courseStatus&&(data.courseStatus.planId||data.courseStatus.checks.length>0||data.courseStatus.paused)&&<section className="learning-panel"><h3>Course plan</h3><p>{data.courseStatus.paused?'Paused. Your drafts and history remain available.':'Active plan. Provider learning is not automatically verified.'}</p><Link to={data.courseStatus.planId?`/learn/build?planId=${data.courseStatus.planId}`:'/learn/build'}>Preview schedule, pause, goal or resource changes</Link>{data.courseStatus.checks.map(c=><p role={c.required?'alert':'status'} key={c.id}>{c.title}: {c.why}</p>)}</section>}
    {(p.courseSources??[]).length>0&&<section className="learning-panel"><h3>Mapped provider sections</h3>{p.courseSources!.map(source=><article key={source.assetId}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a><p>{source.required?'Required mapped source':'Optional resource'}. {e.state.externalStudy?.[source.assetId]?'Study self-reported; provider completion, credential and competency remain unverified.':'Not marked studied.'}</p><button disabled={busy||Boolean(e.archived_at)} onClick={()=>void run(()=>action('provider-study',{assetId:source.assetId}))}>Mark provider study (self-report only)</button><Link to={`/resources/report?resource=${source.resourceId}`}>Report changed or broken section</Link></article>)}</section>}
    {e.archived_at&&<div className="learning-note">History is retained. Restore this enrollment before changing work.<button onClick={()=>void run(()=>action('restore'))}>Restore enrollment</button></div>}
    <details className="workspace-progress learner-detail" open={!lesson||undefined}><summary>Course progress · {data.summary.studied}/{p.lessons.length} lessons studied</summary>
      <div className="learning-progress">{[['Studied',data.summary.studied,p.lessons.length,'Lessons marked studied'],['Attempted',data.summary.attempted,p.tasks.length,'Tasks submitted'],['Evaluated',data.summary.evaluated,p.tasks.length,'Checks run, not necessarily passed'],['Demonstrated',data.summary.demonstrated,p.objectives.filter(o=>o.required).length,'Reviewed and independently demonstrated']].map(([label,value,total,note])=><div key={String(label)}><div><strong>{label}</strong><span>{value}/{total}</span></div><progress aria-label={String(label)} value={Number(value)} max={Math.max(1,Number(total))}/><small>{note}</small></div>)}</div>
    </details>
    <div className="learning-layout"><nav className="learning-course-nav" aria-label="Programme lessons">{viewLink('progress','Course checklist')}{viewLink('focus','Skill focus')}{p.lessons.length>15?<label>Choose lesson<select aria-label="Choose programme unit" value={lessonId??''} disabled={busy} onChange={event=>{if(event.target.value)void run(()=>go(event.target.value));}}><option value="">Choose a lesson</option><CurriculumOptions programme={p}/></select></label>:p.lessons.map(l=><button key={l.id} disabled={busy} aria-current={lessonId===l.id?'step':undefined} onClick={()=>void run(()=>go(l.id))}>{l.title}</button>)}{viewLink('evidence','Attempts')}{viewLink('review','Reviews')}{viewLink('records','Notes & records')}{p.library&&viewLink('handbook','Handbook')}</nav><div className="learning-workspace">
      {lesson&&!controlled&&<OfflineStudyDownload programme={p} lessonId={lesson.id} drafts={e.state.drafts} controlled={false}/>}
      {(lessonId&&!lesson || taskId&&!task)&&<p role="alert">This lesson or task does not exist in your pinned version. Choose a listed lesson; your saved work is retained.</p>}
      {!lesson&&resume&&resumeLesson&&<section className="learning-panel"><h2>Last saved activity</h2>
        <p>{resumeLesson.title} · {resumeStage}{resumeTask&&` · ${resumeTask.title}`}</p>
        {resumeTask&&e.state.drafts[resumeTask.id]&&<p>Account draft saved {new Date(e.state.drafts[resumeTask.id].savedAt).toLocaleString()}.</p>}
        <Link to={programmeHref(id,resumeLesson.id,resumeTask?.id,resume.stage)}>Resume the exact saved activity</Link>
      </section>}
      {!lesson&&view==='focus'&&<ProgrammeFocusPanel data={data}/>}
      {!lesson&&!['records','handbook','focus'].includes(view??'')&&<section className="learning-panel"><h2>{view==='evidence'?'Attempts and evidence':view==='review'?'Revision backlog':'Completion checklist'}</h2>
        <details className="learner-detail"><summary>How progress is measured</summary><p>{data.summary.note}</p></details>
        {view==='evidence'?<>{attempts.map(a=><details key={a.id}><summary>{a.taskId} · {a.result.passed?'task checks passed':a.result.ok?'evaluated; differs':'unassessed'}</summary><p>{a.submittedAt} · {a.taskVersion} · {a.evaluator} · {a.mode}</p><pre>{a.answer}</pre><p>{a.reasoning}</p><p>Assistance: {JSON.stringify(a.assistance)}. {a.explanationStatus}.</p><Link to={programmeHref(id,p.tasks.find(t=>t.id===a.taskId)?.lessonId,a.taskId,'attempt')}>Return to task</Link></details>)}{historyLoading&&<p role="status">Loading attempt history.</p>}{historyError&&<p role="alert">Attempt history could not be refreshed: {historyError.message} <button disabled={historyLoading} onClick={()=>void loadAttempts(historyError.before)}>Retry history refresh</button></p>}{!historyError&&next!==null&&<button disabled={historyLoading} onClick={()=>void loadAttempts(next)}>Load older attempts</button>}{!attempts.length&&!historyLoading&&!historyError&&<p>No submitted attempts yet.</p>}</>:view==='review'?<><p>Starter reviews follow the first attempt, including errors and unassessed work. Repeating the same problem is practice; fresh transfer evidence needs a changed aligned task.</p>{e.state.reviews.map(r=><article key={r.id}><p>{r.taskId} · due {new Date(r.dueAt).toLocaleString()} · {r.status}</p><Link to={programmeHref(id,p.tasks.find(t=>t.id===r.taskId)?.lessonId,r.taskId,'attempt')}>Return for practice</Link><button disabled={busy||Boolean(e.archived_at)} onClick={()=>void run(()=>action('defer',{reviewId:r.id}))}>Defer one day</button></article>)}{!e.state.reviews.length&&<p>No follow-ups scheduled yet.</p>}</>:<><p className="learning-meta">Work awaiting review does not count as demonstrated competency.</p>{data.checklist.map(row=><article key={row.id}><Link to={row.href}>{row.title}</Link><span className="learning-chip">{row.status}</span><details className="learner-detail"><summary>Details</summary><p>{row.why}</p></details></article>)}<button disabled={busy||Boolean(e.archived_at)} onClick={()=>void run(async()=>{await flush();await action('archive');})}>Archive without erasing work</button></>}
      </section>}
      {!lesson&&view==='records'&&(controlled||protectedResume ? <p className="learning-note">Return to your saved activity and leave unaided mode to open your journal.</p> : <ProgrammeRecords key={owner+id} owner={owner} id={id} programme={p} state={e.state} action={async(name,payload)=>{await flush();return action(name,payload);}}/>)}{!lesson&&view==='handbook'&&<ProgrammeHandbook programme={p} enrollmentId={id}/>}
      {lesson&&<section className="learning-panel"><div className="learning-section-heading"><h2>{lesson.title}</h2><span className="learning-chip">~{lesson.minutes} min</span></div><details className="learning-disclosure"><summary>Lesson objectives & preparation</summary><p>{lesson.prerequisites}</p>{lesson.authoringStatus&&<p>{lesson.authoringStatus==='source-adapted'?'Preserved source unit: further teaching depth and preparation review are required before publication.':'Expanded author draft: human review is pending.'}</p>}<p className="learning-meta">Planning estimate: {lesson.minutes} minutes. Adjust your pace; this is not a timer.</p><p><strong>Why required:</strong> {p.objectives.filter(o=>lesson.objectiveIds.includes(o.id)).map(o=>o.text).join(' ')} This supports your goal: {e.state.goal}.</p></details><button disabled={busy||Boolean(e.archived_at)} onClick={()=>void run(()=>action('bookmark',{lessonId:lesson.id,enabled:!e.state.bookmarks?.includes(lesson.id)}))}>{e.state.bookmarks?.includes(lesson.id)?'Remove lesson bookmark':'Bookmark lesson'}</button>
        <div className="learning-stages">{['learn','example','guided'].map(step=><button key={step} disabled={busy||Boolean(e.archived_at)} aria-pressed={stage===step} onClick={()=>void run(()=>go(lesson.id,step))}>{({learn:"Learn",example:"Worked example",guided:"Guided practice"} as Record<string,string>)[step]}</button>)}</div>
        {stage==='learn'&&<>{lesson.teach.map(t=><p key={t}>{t}</p>)}{lesson.preservedSource&&<details><summary>Original source concept and illustration</summary><p>{lesson.preservedSource.goal}</p><p>{lesson.preservedSource.concept}</p><pre>{lesson.preservedSource.example}</pre></details>}<button disabled={busy||Boolean(e.archived_at)} onClick={()=>void run(async()=>{await action('studied',{lessonId:lesson.id});await go(lesson.id,'example');})}>Mark studied · Next example</button></>}
        {stage==='example'&&!controlled&&<><h3>{lesson.example.problem}</h3><pre>{lesson.example.answer}</pre><ol>{lesson.example.trace.map(t=><li key={t}>{t}</li>)}</ol><p>Verify: {lesson.example.verify}</p><p>Common mistakes: {lesson.example.mistakes}</p><p>Trade-off: {lesson.example.tradeoff}</p><button disabled={busy} onClick={()=>void run(()=>go(lesson.id,'guided'))}>Next: guided practice</button></>}
        {stage==='guided'&&!controlled&&<Guided key={lesson.id} prompt={lesson.guided.prompt} scaffold={lesson.guided.scaffold} busy={busy||Boolean(e.archived_at)} submit={async answer=>{const r=await action('guided',{lessonId:lesson.id,answer});return (r.result as {text:string}).text;}}/>}
        <h3>Independent tasks</h3><p>{p.id==='independent-engineer'&&lesson.id==='ie.lesson.001'?'Try the optional diagnostic before reading worked solutions. Use the task to decide what to practise.':'Complete lesson and example first.'}</p>{lesson.taskIds.map(tid=>{const t=p.tasks.find(t=>t.id===tid)!;return <div className="learning-task-row" key={tid}><button disabled={busy||Boolean(e.archived_at)||t.locked} onClick={()=>void run(()=>go(lesson.id,'attempt',tid))}>{t.title}</button><span className="learning-meta">{t.requirement}{t.locked?' · awaiting source review or practice interval':t.transferFor?' · independent transfer':t.policy==='controlled'?' · checkpoint':''}</span></div>;})}
      </section>}
      {lesson&&p.fixtures?.[0]&&<section className="learning-panel"><h3>Practice dataset</h3><p>Sample data. Your queries must also handle the edge cases in each task.</p><div className="learning-tables">{[{name:'customers',columns:['id','name','city'],rows:p.fixtures[0].customers},{name:'orders',columns:['id','customer_id','amount'],rows:p.fixtures[0].orders}].map(table=><div key={table.name}><h4>{table.name}</h4><div className="learning-table-scroll"><table><thead><tr>{table.columns.map(column=><th key={column}>{column}</th>)}</tr></thead><tbody>{table.rows.map((row,i)=><tr key={i}>{row.map((value,j)=><td key={j}>{value}</td>)}</tr>)}</tbody></table></div></div>)}</div></section>}
      {task?.locked&&stage==='attempt'&&<section className="learning-panel"><h2>{task.title}</h2><p>This transfer opens after prerequisite study, a supported source review, and at least 24 hours from the source submission.</p><button disabled={busy} onClick={()=>void run(load)}>Refresh transfer availability</button></section>}
      {task&&!task.locked&&stage==='attempt'&&<><p className="learning-note">{controlled?'Checkpoint mode: no platform assistance; not proctored. Return to the lesson to end checkpoint mode.':'Practice: concept help is always available; task hints and references follow an attempt.'}</p><TaskEditor key={id+task.id} owner={owner} enrollmentId={id} task={task} account={e.state.drafts[task.id]} busy={busy||Boolean(e.archived_at)} changed={changed} criteria={p.rubrics.find(r=>r.id===task.rubricId)!} conflict={draftConflict?.taskId===task.id?draftConflict:undefined} resolveConflict={resolveDraftConflict} clearRecoveryCopy={clearRecoveryCopy} submit={draft=>submitAndRefreshHistory(async()=>{await flush();const r=await action('submit',draft);return r.result as ProgrammeAttempt;},()=>loadAttempts())} run={run}/><ProblemReport key={'report'+task.id} enrollmentId={id} storageKey={`hm:programme-report:${owner}:${id}:${task.id}`} task={task} attempts={attempts.filter(a=>a.taskId===task.id)} busy={busy||Boolean(e.archived_at)} submit={async payload=>{await flush();return (await action('report',payload)).result as {reportId:string;message:string};}}/></>}
      {lesson&&practiceTools&&<>
        <StudioCodeRunner key={activeTask?.id??lesson.id} recoveryKey={`hm:studio-runner:${owner}:${id}:${activeTask?.id??lesson.id}`}/>
        <StudioCoach key={`${activeTask?.id??lesson.id}:${stage}`} enabled={coachAvailable} locked={Boolean(activeTask&&!e.state.taskEvidence[activeTask.id]?.attempts)} ask={async(question,mode,signal)=>{
          await flush();
          return api.post(`/api/programmes/${id}/studio-help`,{revision:revision.current,lessonId:lesson.id,taskId:activeTask?.id,stage,mode,question},{signal,retry:false,timeoutMs:16000});
        }}/>
      </>}
      {lesson&&!controlled&&<ProgrammeNotes key={activeTask?.id??lesson.id} storageKey={`hm:studio-note:${owner}:${id}:${activeTask?.id??lesson.id}`} entries={(e.state.journal??[]).filter(entry=>entry.lessonId===lesson.id&&entry.taskId===activeTask?.id)} disabled={busy||Boolean(e.archived_at)} save={async text=>{await flush();return action('journal-add',{lessonId:lesson.id,taskId:activeTask?.id,text});}}/>}
      {activeReconstruction&&task?.id!==activeReconstruction[0]&&<p className="learning-note">Unaided reconstruction is active. <button disabled={busy} onClick={()=>void run(()=>action('reconstruction-end',{taskId:activeReconstruction[0]}))}>End reconstruction</button></p>}
      {task&&e.state.exposure[task.id]?.reference&&!task.transferFor&&<section className="learning-panel"><h3>Return and reconstruct</h3><p>Close the reference and rebuild unaided. Prior reference exposure stays in history. Repeating this task is reconstruction; a distinct aligned task is still needed for transfer.</p><p>{e.state.reconstruction?.[task.id]?.status??'Not scheduled'} {e.state.reconstruction?.[task.id]?.dueAt}</p><button disabled={busy||Boolean(e.archived_at)} onClick={()=>void run(async()=>{await flush();setHelp('');setHelpOpen(false);await action('reconstruction-plan',{taskId:task.id,dueAt:new Date(Date.now()+86400000).toISOString()});})}>Close reference and schedule tomorrow</button><button disabled={busy||e.state.reconstruction?.[task.id]?.status!=='scheduled'} onClick={()=>void run(async()=>{setHelp('');setHelpOpen(false);await action('reconstruction-start',{taskId:task.id});})}>Begin due unaided reconstruction</button><button disabled={busy||e.state.reconstruction?.[task.id]?.status!=='active'} onClick={()=>void run(()=>action('reconstruction-end',{taskId:task.id}))}>End reconstruction and allow help</button></section>}
      {view==='evidence'&&<LearningAttemptReviews enrollmentId={id} attempts={attempts}/>}
    </div></div>
    {task&&stage==='attempt'&&!controlled&&<><button className="learning-assistance-button" onClick={()=>setHelpOpen(v=>!v)} aria-expanded={helpOpen}>Assistance</button>{helpOpen&&<aside className="learning-help" aria-label="Learning assistance"><h2>What would help?</h2><button onClick={()=>setHelpOpen(false)}>Close assistance</button>{!e.state.taskEvidence[task.id]?.attempts&&<p>Submit an attempt to unlock task hints and the reference.</p>}{[['concept','Explain a concept or prerequisite'],['hint','Give me a task hint'],['review','Review the rubric'],['reference','View reference and reconstruct']].map(([mode,label])=><button key={mode} disabled={busy||Boolean(e.archived_at)||((mode==='hint'||mode==='reference')&&!e.state.taskEvidence[task.id]?.attempts)} onClick={()=>void run(async()=>{await flush();const r=await action('assist',{taskId:task.id,mode});const output=r.result as {text:string;source:string};setHelp(output.source+'\n\n'+output.text);})}>{label}</button>)}<div className="learning-help-output" aria-live="polite">{help}</div><p>Authored lesson assistance</p></aside>}</>}
    {view!=='evidence'&&historyLoading&&<p role="status">Refreshing attempt history…</p>}{view!=='evidence'&&historyError&&<div><p role="alert">Attempt history could not be refreshed: {historyError.message}</p><button disabled={historyLoading} onClick={()=>void loadAttempts(historyError.before)}>Retry attempt history</button></div>}
    <p role="status">{status}</p>
  </>;
}
function Guided({prompt,scaffold,busy,submit}:{prompt:string;scaffold:string;busy:boolean;submit:(answer:string)=>Promise<string>}){const [answer,setAnswer]=useState(scaffold),[feedback,setFeedback]=useState(''),[error,setError]=useState(''),[checking,setChecking]=useState(false);return <><p>{prompt}</p><label htmlFor="programme-guided">Guided answer</label><textarea id="programme-guided" value={answer} maxLength={12000} onChange={e=>setAnswer(e.target.value)}/><button disabled={busy||checking||!answer.trim()} onClick={()=>{setError('');setChecking(true);void submit(answer).then(setFeedback).catch(e=>setError(errorMessage(e))).finally(()=>setChecking(false));}}>Compare my guided attempt</button>{error&&<p role="alert">{error}</p>}{feedback&&<div role="status"><p>Comparison only; no pass awarded.</p><pre>{feedback}</pre></div>}</>;}
function TaskEditor({owner,enrollmentId,task,account,busy,changed,submit,criteria,run,conflict,resolveConflict,clearRecoveryCopy}:{owner:string;enrollmentId:string;task:ProgrammeTask;account?:{answer:string;reasoning:string;verification?:string;savedAt:string};busy:boolean;changed:(d:Draft)=>void;submit:(d:Draft)=>Promise<ProgrammeAttempt>;criteria:ProgrammeDefinition['rubrics'][number];run:(fn:()=>Promise<unknown>)=>Promise<void>;conflict?:{taskId:string;local:Draft;account:Draft};resolveConflict:(choice:'account'|'recovery',local:Draft)=>void;clearRecoveryCopy:(draft:Draft)=>void}){
  const storageKey=programmeDraftStorageKey(owner,enrollmentId,task.id);
  const accountCopy:Draft|undefined=account?{...account,taskId:task.id}:undefined;
  const [recovery]=useState(()=>readProgrammeDraftCopy(sessionStorage,storageKey,task.id));
  const [recoveryConflict,setRecoveryConflict]=useState(()=>programmeDraftConflict(recovery,accountCopy));
  const [initial]=useState(()=>preferredProgrammeDraft(recovery,accountCopy,task.id));
  const [answer,setAnswer]=useState(initial.answer),[reasoning,setReasoning]=useState(initial.reasoning),[verification,setVerification]=useState(initial.verification??''),[attempt,setAttempt]=useState<ProgrammeAttempt|null>(null),[submitting,setSubmitting]=useState(false);
  const activeConflict=conflict??(recoveryConflict&&recovery&&accountCopy?{taskId:task.id,local:recovery,account:accountCopy}:undefined);
  const submittingRef=useRef(false);
  const submitAttempt=()=>{if(submittingRef.current||activeConflict)return;submittingRef.current=true;setSubmitting(true);void run(async()=>setAttempt(await submit({taskId:task.id,answer,reasoning,verification}))).finally(()=>{submittingRef.current=false;setSubmitting(false);});};
  const chooseCopy=(choice:'account'|'recovery')=>{
    if(!activeConflict)return;
    const selected=choice==='account'?activeConflict.account:activeConflict.local;
    setAnswer(selected.answer);setReasoning(selected.reasoning);setVerification(selected.verification??'');
    setRecoveryConflict(false);
    if(conflict){resolveConflict(choice,activeConflict.local);return;}
    if(choice==='account')clearRecoveryCopy(activeConflict.local);
    else changed({...activeConflict.local,taskId:task.id});
  };
  return <section className="learning-panel"><h2>{task.title}</h2><p>{task.problem}</p><pre>{task.examples}</pre><p>Submit: {task.format}, explanation and boundary-case verification. {task.difficulty?`Task role: ${task.difficulty}; calibration pending.`:''}</p><details><summary>Task rubric and performance levels</summary><ul>{[...criteria.criteria,...criteria.levels].map(c=><li key={c}>{c}</li>)}</ul></details>
    {activeConflict&&<div role="alert" className="learning-alert"><h3>Choose which draft to keep</h3><p>These drafts differ. Compare both before choosing; neither copy has been replaced.</p><div><h4>Browser recovery draft {activeConflict.local.savedAt&&`· ${new Date(activeConflict.local.savedAt).toLocaleString()}`}</h4><pre>{activeConflict.local.answer}</pre><p>{activeConflict.local.reasoning}</p><p>{activeConflict.local.verification}</p></div><div><h4>Saved account draft {activeConflict.account.savedAt&&`· ${new Date(activeConflict.account.savedAt).toLocaleString()}`}</h4><pre>{activeConflict.account.answer}</pre><p>{activeConflict.account.reasoning}</p><p>{activeConflict.account.verification}</p></div><button disabled={busy} onClick={()=>chooseCopy('account')}>Keep saved account draft</button><button disabled={busy} onClick={()=>chooseCopy('recovery')}>Use browser recovery draft</button></div>}
    <label htmlFor="programme-answer">Your answer</label><textarea disabled={Boolean(activeConflict)} id="programme-answer" value={answer} maxLength={12000} placeholder="Learn and trace the example before attempting this task." onChange={e=>{setAnswer(e.target.value);changed({taskId:task.id,answer:e.target.value,reasoning,verification});}}/><label htmlFor="programme-reasoning">Your reasoning and verification</label><textarea disabled={Boolean(activeConflict)} id="programme-reasoning" value={reasoning} maxLength={6000} onChange={e=>{setReasoning(e.target.value);changed({taskId:task.id,answer,reasoning:e.target.value,verification});}}/><p>{task.attemptRequirements?.guidance}</p><label htmlFor="programme-verification">Separate verification or boundary example</label><textarea disabled={Boolean(activeConflict)} id="programme-verification" maxLength={6000} value={verification} onChange={e=>{setVerification(e.target.value);changed({taskId:task.id,answer,reasoning,verification:e.target.value});}}/><details><summary>Compare current account draft</summary><pre>{account?.answer??'No account answer saved.'}</pre><p>{account?.reasoning}</p></details><button disabled={busy||submitting||Boolean(activeConflict)||!answer.trim()||Boolean(task.attemptRequirements?.explanation!==false&&!reasoning.trim())||Boolean(task.attemptRequirements?.verification&&!verification.trim())} onClick={submitAttempt}>{submitting?'Saving attempt…':'Submit independent attempt'}</button>{attempt&&<p role="status">{attempt.result.passed?'Fixture checks passed; explanation review pending.':attempt.result.ok?'Evaluated; output differs.':attempt.result.error??'Saved for self-review.'} Attempt {attempt.id} saved.</p>}</section>;
}
function ProblemReport({enrollmentId,storageKey,task,attempts,busy,submit}:{enrollmentId:string;storageKey:string;task:ProgrammeTask;attempts:ProgrammeAttempt[];busy:boolean;submit:(p:object)=>Promise<{reportId:string;message:string}>}){
  const [recovered]=useState(()=>{try{return JSON.parse(sessionStorage.getItem(storageKey)??'null') as {reason?:string;notes?:string;ack?:string}|null;}catch{return null;}});
  const [reason,setReason]=useState(recovered?.reason??'unclear instructions'),[notes,setNotes]=useState(recovered?.notes??''),[shared,setShared]=useState(''),[ack,setAck]=useState(recovered?.ack??''),[error,setError]=useState(''),[sending,setSending]=useState(false);
  const [savedReports,setSavedReports]=useState<{id:string;notes:string;created_at:string}[]>([]);
  useEffect(()=>{try{sessionStorage.setItem(storageKey,JSON.stringify({reason,notes,ack}));}catch{/* Text remains in the open form. */}},[storageKey,reason,notes,ack]);
  useEffect(()=>{let alive=true;api.get<{id:string;notes:string;created_at:string}[]>(`/api/programmes/${enrollmentId}/reports?taskId=${encodeURIComponent(task.id)}`).then(rows=>{if(alive)setSavedReports(rows);}).catch(e=>{if(alive)setError(errorMessage(e));});return()=>{alive=false;};},[enrollmentId,task.id,ack]);
  return <details className="learning-panel"><summary>Report a problem with this task</summary><p>Task {task.id}, version {task.version}. Notes stay private; no draft is attached automatically. Sharing an attempt is optional. No competency penalty applies.</p><label>Problem type<select value={reason} onChange={e=>{setReason(e.target.value);setAck('');}}>{['unclear instructions','missing prerequisite','suspected incorrect answer'].map(r=><option key={r}>{r}</option>)}</select></label><label htmlFor="programme-report-notes">Report notes</label><textarea id="programme-report-notes" maxLength={3000} value={notes} onChange={e=>{setNotes(e.target.value);setAck('');}}/><label>Optional attempt to share<select value={shared} onChange={e=>{setShared(e.target.value);setAck('');}}><option value="">Do not share an attempt</option>{attempts.map(a=><option key={a.id} value={a.id}>{a.submittedAt} · {a.id}</option>)}</select></label><button disabled={busy||sending||!notes.trim()||Boolean(ack)} onClick={()=>{setError('');setSending(true);void submit({taskId:task.id,reason,notes,sharedAttemptId:shared||null}).then(r=>setAck(r.message+' Report '+r.reportId)).catch(e=>setError(errorMessage(e))).finally(()=>setSending(false));}}>Send task report</button>{ack&&<p role="status">{ack}</p>}{error&&<p role="alert">{error} Your notes are retained.</p>}{savedReports.map(r=><p key={r.id}>Saved report {r.id} · {new Date(r.created_at).toLocaleString()} · {r.notes}</p>)}</details>;
}
