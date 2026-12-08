import { readFileSync } from 'node:fs';
import type { SpecializationBacklog, SpecializationPlanState } from '@hailmary/types/src/specializations';
import { ApiError } from '../middleware/errorHandler';
import { inputText } from './programmes';
import { isUuid } from './courseBuilder';
export const specializationBacklog=JSON.parse(readFileSync(require.resolve('@hailmary/types/specializations.json'),'utf8')) as SpecializationBacklog;
export function emptySpecializationPlan():SpecializationPlanState{return {decision:'unselected',rationale:'',author:'',reviewer:'',maintainer:'',authorHours:0,reviewHours:0,maintenanceHours:0,capacityUrl:'',capacityCheckedAt:'',reuse:[],gates:Object.fromEntries(specializationBacklog.gates.map(g=>[g.id,{status:'pending',note:'',url:'',checkedAt:''}]))};}
const fail=():never=>{throw new ApiError(400,'VALIDATION_ERROR','Check specialization fields, evidence dates, HTTPS URLs and module references.');};
const object=(v:unknown)=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:fail();
const text=(v:unknown,max:number)=>inputText(v,max).trim();
function link(v:unknown){const s=text(v,2048);if(!s)return '';try{const u=new URL(s);if(u.protocol!=='https:'||u.username||u.password)return fail();return u.href;}catch{return fail();}}
function day(v:unknown){const s=text(v,10),n=Date.parse(s+'T00:00:00Z');if(s&&(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(n)||new Date(n).toISOString().slice(0,10)!==s||n>Date.now()))return fail();return s;}
export function specializationPlan(value:unknown):SpecializationPlanState{
 const v=object(value);if(!['unselected','candidate','deferred'].includes(String(v.decision))||!Array.isArray(v.reuse)||v.reuse.length>20)return fail();
 const hours=(x:unknown)=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=40?x:fail();
 const gates=object(v.gates);if(Object.keys(gates).length!==specializationBacklog.gates.length)return fail();
 const mapped=Object.fromEntries(specializationBacklog.gates.map(g=>{const r=object(gates[g.id]);if(!['pending','blocked','evidence-recorded'].includes(String(r.status)))return fail();const url=link(r.url),checkedAt=day(r.checkedAt),note=text(r.note,2000);if(r.status==='evidence-recorded'&&(!url||!checkedAt||!note))return fail();return [g.id,{status:r.status as 'pending'|'blocked'|'evidence-recorded',note,url,checkedAt}];}));
 const reuse=v.reuse.map(raw=>{const r=object(raw);if(!isUuid(r.moduleId))return fail();const why=text(r.why,600);if(!why)return fail();return {moduleId:r.moduleId as string,why};});if(new Set(reuse.map(r=>r.moduleId)).size!==reuse.length)return fail();
 const state={decision:v.decision as SpecializationPlanState['decision'],rationale:text(v.rationale,3000),author:text(v.author,160),reviewer:text(v.reviewer,160),maintainer:text(v.maintainer,160),authorHours:hours(v.authorHours),reviewHours:hours(v.reviewHours),maintenanceHours:hours(v.maintenanceHours),capacityUrl:link(v.capacityUrl),capacityCheckedAt:day(v.capacityCheckedAt),reuse,gates:mapped};
 if(Buffer.byteLength(JSON.stringify(state))>60000)return fail();return state;
}
export function specializationBlockers(s:SpecializationPlanState,demand:number|null,modules:{id:string;reviewed:boolean}[],now=Date.now()){
 const current=(d:string)=>{const age=now-Date.parse(d+'T00:00:00Z');return Number.isFinite(age)&&age>=0&&age<=90*86400000;};
 const blockers:string[]=[];if(demand===null)blockers.push('Demand is unknown or below the privacy reporting threshold; no launch order is established.');
 if(!s.rationale)blockers.push('Document demand, observed outcomes and the reason for the proposed order.');
 if(!s.author||!s.reviewer||!s.maintainer||s.author.toLowerCase()===s.reviewer.toLowerCase())blockers.push('Name an author, independent reviewer and maintenance owner.');
 if(!s.authorHours||!s.reviewHours||!s.maintenanceHours||!s.capacityUrl||!current(s.capacityCheckedAt))blockers.push('Current evidence of available weekly author, review and maintenance capacity is required.');
 for(const g of specializationBacklog.gates){const r=s.gates[g.id];if(r.status!=='evidence-recorded'||!r.note||!r.url||!current(r.checkedAt))blockers.push(g.title+': actual current evidence is required.');}
 for(const r of s.reuse)if(!modules.some(m=>m.id===r.moduleId&&m.reviewed))blockers.push('A proposed shared module is missing, unpublished or requires renewed review.');
 blockers.push('This is a release plan, not a course publication. The exact authored programme and observed outcomes must pass the existing independent review/release process.');
 return blockers;
}
