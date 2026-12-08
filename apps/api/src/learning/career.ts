import type { CareerApplication, CareerState, CareerGap } from '@hailmary/types/src/career';
import type { Enrollment, ProgrammeDefinition } from '@hailmary/types/src/programmes';
import { ApiError } from '../middleware/errorHandler';
import { inputText, programmeRoute, supportedObjectives } from './programmes';
const invalid=():never=>{throw new ApiError(400,'VALIDATION_ERROR','Check career fields, unique identifiers, dates and HTTPS source links.');};
const object=(v:unknown):Record<string,unknown>=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:invalid();
const text=(v:unknown,max:number,min=0)=>inputText(v,max,min).trim();
export function careerUrl(v:unknown){const s=text(v,2048);if(!s)return '';try{const u=new URL(s);if(u.protocol!=='https:'||u.username||u.password)return invalid();return u.href;}catch{return invalid();}}
function date(v:unknown){const s=text(v,10),n=Date.parse(s+'T00:00:00Z');if(s&&(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(n)||new Date(n).toISOString().slice(0,10)!==s))return invalid();return s;}
function uuid(v:unknown){const s=text(v,36);return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)?s:invalid();}
export function careerState(value:unknown):CareerState{
 const v=object(value);if(!Array.isArray(v.applications)||v.applications.length>100||!Array.isArray(v.requirements)||v.requirements.length>30)return invalid();
 const applications=v.applications.map(raw=>{const a=object(raw);if(!['official','third-party','unknown'].includes(String(a.provenance))||!['saved','applied','interview','offer','rejected','withdrawn'].includes(String(a.status)))return invalid();const checkedAt=date(a.checkedAt);if(checkedAt&&checkedAt>new Date().toISOString().slice(0,10))return invalid();return {id:uuid(a.id),company:text(a.company,160,1),role:text(a.role,160,1),url:careerUrl(a.url),provenance:a.provenance as CareerApplication['provenance'],checkedAt,postedAt:date(a.postedAt),deadline:date(a.deadline),status:a.status as CareerApplication['status'],notes:text(a.notes,3000),nextAction:text(a.nextAction,500)};});
 const requirements=v.requirements.map(raw=>{const r=object(raw);return {id:uuid(r.id),text:text(r.text,600,1),programmeId:text(r.programmeId,160),objectiveId:text(r.objectiveId,200)};});
 if(new Set(applications.map(a=>a.id)).size!==applications.length||new Set(requirements.map(r=>r.id)).size!==requirements.length||requirements.some(r=>Boolean(r.programmeId)!==Boolean(r.objectiveId)))return invalid();
 const state={role:text(v.role,160),jd:text(v.jd,12000),sourceUrl:careerUrl(v.sourceUrl),requirements,applications};if(Buffer.byteLength(JSON.stringify(state))>150000)return invalid();return state;
}
export function careerGaps(state:CareerState,records:{enrollment:Enrollment;programme:ProgrammeDefinition}[],now=Date.now()):CareerGap[]{
 return state.requirements.map(r=>{
  const candidates=records.filter(({enrollment:e,programme:p})=>!e.archived_at&&p.id===r.programmeId&&p.objectives.some(o=>o.id===r.objectiveId));
  if(!r.objectiveId||!candidates.length)return {id:r.id,text:r.text,status:'unknown',why:'No selected objective in an active owner enrollment. Missing evidence is unknown, not failure.',href:null};
  const described=candidates.map(({enrollment:e,programme:p})=>{
   // Apply the same rubric + delayed independent transfer rule to selected optional objectives too.
   const filtered={...e,state:{...e.state,humanReviews:Object.fromEntries(Object.entries(e.state.humanReviews??{}).filter(([,v])=>Number.isFinite(Date.parse(v.submittedAt))&&Date.parse(v.submittedAt)<=now&&now-Date.parse(v.submittedAt)<=90*86400000))}};
   const supported=supportedObjectives(filtered,{...p,objectives:p.objectives.map(o=>({...o,required:o.id===r.objectiveId}))}).includes(r.objectiveId);
   const task=p.tasks.find(t=>t.objectiveIds.includes(r.objectiveId)&&!t.transferFor);
   const attempted=p.tasks.filter(t=>t.objectiveIds.includes(r.objectiveId)).some(t=>e.state.taskEvidence[t.id]?.attempts>0||Object.values(e.state.humanReviews??{}).some(v=>v.taskId===t.id));
   return {id:r.id,text:r.text,status:supported?'supported' as const:attempted?'review-pending' as const:'unknown' as const,why:supported?'Current-version human rubric support plus delayed independent transfer within 90 days. Requirement mapping is learner-selected and still needs role review.':attempted?'Relevant work exists; recent human support and delayed independent transfer are incomplete or disputed. No readiness score is inferred.':'The objective is mapped, but there is no recorded attempt or human evidence. Ability remains unknown; enrollment alone is not support.',href:programmeRoute(e.id,task?.lessonId,task?.id,'attempt'),enrollmentId:e.id,version:e.version};
  });return described.find(g=>g.status==='supported')??described[0];
 });
}
