import { courseCatalogue } from '../lib/courseCatalogue';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { PlannerSnapshot, PlannerState, StudyBlock } from '@hailmary/types/src/learningPlanner';
import { useAuth } from '../auth/useAuth';
import { api } from '../lib/api';
import { programmeHref, type ProgrammeSummary } from '../lib/programmes';
import { AuthGate } from '../components/ui/AuthGate';
import { RevisionPreferences } from '../components/RevisionPreferences';
import { LearningPageHeader } from '../components/ui/LearningPageHeader';
import { StatusMessage } from '../components/ui/StatusMessage';
import './LearningStudio.css';

const relatedPages = [
  { to: '/learn', label: 'Learning Studio' }, { to: '/learn/build', label: 'Course Maker' },
  { to: '/path', label: 'Learning Path' }, { to: '/missions', label: 'Mission Log' },
];

export default function LearningPlanner(){const {user}=useAuth();return <Planner key={user?.id??'guest'} signedIn={Boolean(user)} owner={user?.id??'guest'}/>;}
function Planner({signedIn,owner}:{signedIn:boolean;owner:string}){
  const [saved,setSaved]=useState<PlannerSnapshot|null>(null),[draft,setDraft]=useState<PlannerState|null>(null);
  const [enrollments,setEnrollments]=useState<ProgrammeSummary[]>([]),[error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[reload,setReload]=useState(0);
  const [search,setSearch]=useState(''),[category,setCategory]=useState('all'),[wishlistOnly,setWishlistOnly]=useState(false);
  const [enrollmentId,setEnrollmentId]=useState(''),[title,setTitle]=useState(''),[start,setStart]=useState(''),[minutes,setMinutes]=useState(45),[kind,setKind]=useState<StudyBlock['kind']>('study'),[editing,setEditing]=useState('');
  const request=useRef<{body:string;id:string}|null>(null);
  useEffect(()=>{let alive=true;if(!signedIn)return;setError('');
    Promise.allSettled([api.get<PlannerSnapshot>('/api/learning-planner'),api.get<ProgrammeSummary[]>('/api/programmes/overview')]).then(([p,e])=>{
      if(!alive)return;
      if(p.status==='fulfilled'){setSaved(p.value);setDraft(p.value.state);try{const raw=sessionStorage.getItem('hm-planner:'+owner);if(raw){const recovery=JSON.parse(raw);if(Array.isArray(recovery.state?.wishlist)&&Array.isArray(recovery.state?.blocks)&&typeof recovery.state.weeklyMinutes==='number'&&Number.isSafeInteger(recovery.revision)){setDraft(recovery.state);setSaved({...p.value,revision:recovery.revision});setMessage('Recovered this account’s unsaved tab draft. If saved data changed elsewhere, saving will report a conflict.');}}}catch{/* Account storage remains available without tab recovery. */}}else setError(p.reason.message);
      if(e.status==='fulfilled')setEnrollments(e.value);else setError(v=>v+' Enrollment list unavailable: '+e.reason.message);
    });return()=>{alive=false;};
  },[signedIn,reload,owner]);
  const dirty=Boolean(saved&&draft&&JSON.stringify(saved.state)!==JSON.stringify(draft));
  useEffect(()=>{if(!saved||!draft)return;try{if(dirty)sessionStorage.setItem('hm-planner:'+owner,JSON.stringify({revision:saved.revision,state:draft}));else sessionStorage.removeItem('hm-planner:'+owner);}catch{/* Saving on the account is still available. */}},[draft,saved,owner,dirty]);
  useEffect(()=>{const warn=(event:BeforeUnloadEvent)=>{if(dirty){event.preventDefault();event.returnValue='';}};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[dirty]);
  const save=async()=>{if(!draft||!saved)return;setBusy(true);setError('');setMessage('');try{
    const body=JSON.stringify({revision:saved.revision,state:draft});if(request.current?.body!==body)request.current={body,id:crypto.randomUUID()};
    const value=await api.post<PlannerSnapshot>('/api/learning-planner',{revision:saved.revision,state:draft,requestId:request.current.id});
    setSaved(value);setDraft(value.state);request.current=null;window.dispatchEvent(new Event('learning-changed'));setMessage('Wishlist and schedule saved. Learning evidence is unchanged.');
  }catch(e){setError(e instanceof Error?e.message:'Saving failed. Your changes are still here.');}finally{setBusy(false);}};
  const toggle=(id:string)=>{if(draft)setDraft({...draft,wishlist:draft.wishlist.includes(id)?draft.wishlist.filter(v=>v!==id):[...draft.wishlist,id]});};
  const add=()=>{if(!draft)return;setError('');const date=new Date(start);if(!enrollmentId||!title.trim()||!start||!Number.isFinite(date.getTime())||!Number.isInteger(minutes)||minutes<15||minutes>240){setError('Choose an enrollment, title, start time and 15–240 minute duration.');return;}
    const block:StudyBlock={id:editing||crypto.randomUUID(),enrollmentId,title:title.trim(),startsAt:date.toISOString(),minutes,kind,status:'scheduled'};
    const rest=draft.blocks.filter(b=>b.id!==editing);if(rest.some(b=>b.status==='scheduled'&&Date.parse(b.startsAt)<date.getTime()+minutes*60000&&date.getTime()<Date.parse(b.startsAt)+b.minutes*60000)){setError('This block overlaps another scheduled block. Choose another time.');return;}
    setDraft({...draft,blocks:[...rest,block]});setEditing('');setTitle('');setMessage('Block added to your draft. Save changes to keep it.');
  };
  const courses=courseCatalogue.filter(c=>(category==='all'||c.category===category)&&(!wishlistOnly||draft?.wishlist.includes(c.id))&&`${c.title} ${c.outcome}`.toLowerCase().includes(search.toLowerCase()));
  const active=enrollments.filter(e=>!e.archived),zone=Intl.DateTimeFormat().resolvedOptions().timeZone;
  const monday=new Date();monday.setHours(0,0,0,0);monday.setDate(monday.getDate()-(monday.getDay()+6)%7);const end=new Date(monday);end.setDate(end.getDate()+7);
  const thisWeek=draft?.blocks.filter(b=>b.status==='scheduled'&&Date.parse(b.startsAt)>=monday.getTime()&&Date.parse(b.startsAt)<end.getTime()).reduce((n,b)=>n+b.minutes,0)??0;
  return <div className="learning-studio learning-planner"><LearningPageHeader title="Courses and study planner" description="Explore the course roadmap, save interests and plan time for your enrolled courses. Planned courses require authoring and review before enrollment. Company routes do not promise employment, free exams or credentials." links={relatedPages} />
    {error&&<StatusMessage tone="error" message={error} />}{message&&<StatusMessage tone="info" message={message} />}
    {signedIn&&!saved&&<p role="status">Account planning is unavailable until loaded successfully. <button onClick={()=>setReload(v=>v+1)}>Retry</button></p>}
    {!signedIn&&<AuthGate title="Save your wishlist and schedule" description="Sign in to keep your plans on your account."/>}
    {draft&&<section className="learning-panel planner-save-bar"><p>{dirty?'You have unsaved changes.':'Saved account plan.'}</p><button disabled={busy||!dirty} onClick={()=>void save()}>{busy?'Saving…':'Save wishlist and schedule'}</button>{dirty&&<details><summary>Keep or discard unsaved changes</summary><button disabled={busy||!dirty} onClick={()=>{if(window.confirm('Discard unsaved planner changes and load the saved account plan?')){try{sessionStorage.removeItem('hm-planner:'+owner);}catch{/* Optional recovery. */}setDraft(null);setSaved(null);setReload(v=>v+1);}}}>Discard changes and reload saved plan</button><p>After a conflict, keep a copy of your draft before reloading. <button onClick={()=>{const file=new Blob([JSON.stringify(draft,null,2)],{type:'application/json'}),url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download='hailmary-planner-draft.json';a.click();URL.revokeObjectURL(url);}}>Download draft copy</button></p></details>}</section>}
    <section className="learning-panel"><h2>Course catalogue</h2><label htmlFor="catalogue-search">Search courses</label><input id="catalogue-search" value={search} onChange={e=>setSearch(e.target.value)}/><label htmlFor="catalogue-category">Category</label><select id="catalogue-category" value={category} onChange={e=>setCategory(e.target.value)}><option value="all">All categories</option>{[...new Set(courseCatalogue.map(c=>c.category))].map(c=><option key={c}>{c}</option>)}</select><label className="learning-check"><input type="checkbox" checked={wishlistOnly} onChange={e=>setWishlistOnly(e.target.checked)}/>Wishlist only ({draft?.wishlist.length??0})</label>
      {!courses.length&&<p>No matching courses.</p>}<div className="learning-catalogue-grid">{courses.map(c=><article className="learning-panel" key={c.id}><h3>{c.title}</h3><p>{c.status==='planned'?'Planned · not available for enrollment':'Teaching preview · publication review pending'}</p><p>{c.outcome}</p><p>Prerequisites: {c.prerequisites}.</p>{c.href&&<Link to={c.href}>Explore teaching previews</Link>}<button disabled={!draft||busy} aria-pressed={draft?.wishlist.includes(c.id)??false} onClick={()=>toggle(c.id)}>{draft?.wishlist.includes(c.id)?'Remove from wishlist':'Add to wishlist'}: {c.title}</button></article>)}</div>
    </section>
    {signedIn&&<RevisionPreferences enrollments={enrollments}/>}
    {draft&&<fieldset disabled={busy} className="border-0 p-0 m-0"><section className="learning-panel"><h2>Study scheduler</h2><label htmlFor="global-review-budget">Review budget across all courses (minutes per 24 hours)</label><input id="global-review-budget" type="number" min={15} max={120} step={15} value={draft.dailyReviewMinutes??30} onChange={e=>setDraft({...draft,dailyReviewMinutes:Number(e.target.value)})}/><p>Times use {zone}. Blocks reserve time; they do not mark tasks complete. Missed blocks remain visible until you move, cancel or remove them.</p><label htmlFor="weekly-budget">Weekly study budget (minutes)</label><input id="weekly-budget" type="number" min={30} max={2400} step={15} value={draft.weeklyMinutes} onChange={e=>setDraft({...draft,weeklyMinutes:Number(e.target.value)})}/><p>This week (Monday–Sunday): {thisWeek} / {draft.weeklyMinutes} minutes scheduled.{thisWeek>draft.weeklyMinutes?' Your plan exceeds your budget; adjust it before committing your time.':''}</p>
      <label htmlFor="block-course">Enrolled course</label><select id="block-course" value={enrollmentId} onChange={e=>setEnrollmentId(e.target.value)}><option value="">Choose an active enrollment</option>{active.map(e=><option key={e.enrollmentId} value={e.enrollmentId}>{e.title} · {e.version}</option>)}</select>{!active.length&&<p>No active enrollments. You can still wishlist courses; published courses can be enrolled through Studio.</p>}
      <label htmlFor="block-title">Session goal</label><input id="block-title" maxLength={160} value={title} onChange={e=>setTitle(e.target.value)}/><label htmlFor="block-time">Start ({zone})</label><input id="block-time" type="datetime-local" value={start} onChange={e=>setStart(e.target.value)}/><label htmlFor="block-minutes">Duration in minutes</label><input id="block-minutes" type="number" min={15} max={240} step={15} value={minutes} onChange={e=>setMinutes(Number(e.target.value))}/><label htmlFor="block-kind">Activity</label><select id="block-kind" value={kind} onChange={e=>setKind(e.target.value as StudyBlock['kind'])}>{['study','review','practice'].map(k=><option key={k}>{k}</option>)}</select><button disabled={!active.length} onClick={add}>{editing?'Update draft block':'Add draft block'}</button>{editing&&<button onClick={()=>{setEditing('');setTitle('');}}>Stop editing</button>}
      <ol>{[...draft.blocks].sort((a,b)=>Date.parse(a.startsAt)-Date.parse(b.startsAt)).map(b=><li key={b.id} className="learning-panel"><h3>{b.title}</h3><p>{new Date(b.startsAt).toLocaleString()} · {b.minutes} minutes · {b.kind} · {b.status}{b.status==='scheduled'&&Date.parse(b.startsAt)+b.minutes*60000<Date.now()?' · past time; no completion inferred':''}</p><Link to={programmeHref(b.enrollmentId)}>Open course in Studio</Link><button onClick={()=>{setEditing(b.id);setEnrollmentId(b.enrollmentId);setTitle(b.title);const local=new Date(b.startsAt);setStart(new Date(local.getTime()-local.getTimezoneOffset()*60000).toISOString().slice(0,16));setMinutes(b.minutes);setKind(b.kind);}}>Edit or reschedule</button>{b.status==='scheduled'&&<button onClick={()=>setDraft({...draft,blocks:draft.blocks.map(v=>v.id===b.id?{...v,status:'cancelled'}:v)})}>Cancel block</button>}<button onClick={()=>setDraft({...draft,blocks:draft.blocks.filter(v=>v.id!==b.id)})}>Remove block</button></li>)}</ol>{!draft.blocks.length&&<p>No study blocks planned.</p>}
    </section></fieldset>}
  </div>;
}
