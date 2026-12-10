import { createHash, randomUUID } from 'node:crypto';
import type { ProgrammeDefinition, ProgrammeState } from '@hailmary/types/src/programmes';
import { ApiError } from '../middleware/errorHandler';
const object=(v:unknown):Record<string,unknown>=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{};
const text=(v:unknown,max:number)=>typeof v==='string'&&v.length<=max?v:'';
export function validateLibrary(p:ProgrammeDefinition){
  if(!p.library)return;
  const l=p.library,fail=():never=>{throw new ApiError(400,'LIBRARY_INVALID','Use complete bounded reference/glossary/trace records with known lesson and task mappings.');};
  for(const key of ['references','glossary','traces','roles','externalPractice','capstoneLessonIds','relatedProgrammes'] as const)if(!Array.isArray(l[key])||l[key].length>1000)fail();
  const strings=(value:unknown,max=4000):value is string[]=>Array.isArray(value)&&value.length<=1000&&value.every(v=>typeof v==='string'&&v.length<=max);
  const known=(value:unknown)=>strings(value,200)&&value.every(id=>p.lessons.some(l=>l.id===id));
  for(const r of l.references)if(!r||typeof r.id!=='string'||typeof r.url!=='string'||r.url.length>2048||!known(r.lessonIds))fail();
  for(const r of l.glossary)if(!r||!strings([r.id,r.term,r.definition]))fail();
  for(const r of l.traces)if(!r||!strings([r.id,r.title])||!Array.isArray(r.steps)||r.steps.length>100||r.steps.some(row=>!Array.isArray(row)||row.length!==3||!Array.isArray(row[0])||row[0].length>100||row[0].some(v=>typeof v!=='string'&&typeof v!=='number')||!Array.isArray(row[1])||row[1].some(v=>!Number.isInteger(v)||v<0||v>=row[0].length)||typeof row[2]!=='string'||row[2].length>4000))fail();
  for(const r of l.roles)if(!r||!strings([r.id,r.title,r.mappingStatus])||!known(r.sourceLessonIds))fail();
  for(const r of l.externalPractice)if(!r||!strings([r.title,r.slug,r.guidance,r.referenceId,r.lessonId])||!known([r.lessonId])||!l.references.some(ref=>ref.id===r.referenceId))fail();
  if(!known(l.capstoneLessonIds)||typeof l.sourceStatus!=='string'||l.sourceStatus.length>4000)fail();
  for(const r of l.relatedProgrammes)if(!r||!strings([r.id,r.version,r.note]))fail();
  if(!l.legacyPreferences||!strings(l.legacyPreferences.startingLevels)||!strings(l.legacyPreferences.careerInterests)||!Array.isArray(l.legacyPreferences.dailyHours)||l.legacyPreferences.dailyHours.some(n=>typeof n!=='number'||!Number.isFinite(n)||n<=0||n>12))fail();
  if(l.importMap&&(Object.keys(l.importMap).length>1000||Object.values(l.importMap).some(id=>typeof id!=='string'||!p.tasks.some(t=>t.id===id))))fail();
}
export function publicLibrary(p:ProgrammeDefinition){
  const l=p.library;if(!l)return undefined;
  const safeUrl=(value:string)=>{try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password;}catch{return false;}};
  return {references:l.references.filter(r=>safeUrl(r.url)).map(r=>({id:r.id,url:r.url,lessonIds:r.lessonIds})),glossary:l.glossary.map(r=>({id:r.id,term:r.term,definition:r.definition})),
    traces:l.traces.map(r=>({id:r.id,title:r.title,steps:r.steps.filter(Array.isArray).map(row=>[Array.isArray(row[0])?row[0].filter(v=>typeof v==='number'||typeof v==='string'):[],Array.isArray(row[1])?row[1].filter(v=>Number.isInteger(v)):[],typeof row[2]==='string'?row[2]:''])})),
    roles:l.roles.map(r=>({id:r.id,title:r.title,sourceLessonIds:r.sourceLessonIds,mappingStatus:r.mappingStatus})),
    legacyPreferences:{startingLevels:l.legacyPreferences.startingLevels,careerInterests:l.legacyPreferences.careerInterests,dailyHours:l.legacyPreferences.dailyHours},
    externalPractice:l.externalPractice.map(r=>({title:r.title,slug:r.slug,guidance:r.guidance,referenceId:r.referenceId,lessonId:r.lessonId})),capstoneLessonIds:l.capstoneLessonIds,sourceStatus:l.sourceStatus,relatedProgrammes:l.relatedProgrammes.map(r=>({id:r.id,version:r.version,note:r.note}))};
}
export function importPreview(p:ProgrammeDefinition,s:ProgrammeState,input:unknown){
  const raw=JSON.stringify(input);if(!raw||Buffer.byteLength(raw)>1000000)throw new ApiError(400,'IMPORT_INVALID','Use a JSON learning-record file of at most 1,000,000 bytes. Keep larger originals for recovery.');
  if(Buffer.byteLength(JSON.stringify(input,null,1))>1100000)throw new ApiError(400,'IMPORT_INVALID','Normalized record size exceeds the recovery limit. Keep the original file; nothing was imported.');
  const root=object(input),offline=root.format==='hailmary-offline-drafts/1',native=root.format==='hailmary-programme-export/1'||offline,enrollment=object(root.enrollment),source=offline?{drafts:object(root.drafts)}:native?object(enrollment.state):root;
  if(offline&&(root.programmeId!==p.id||root.version!==p.version||!p.lessons.some(l=>l.id===root.lessonId)))throw new ApiError(400,'OFFLINE_VERSION_MISMATCH','Import offline drafts only into their original programme and version. Keep the original file.');
  if(offline&&Object.keys(object(root.drafts)).some(id=>!p.tasks.some(t=>t.id===id&&t.lessonId===root.lessonId&&t.policy==='practice'&&!t.transferFor)))throw new ApiError(400,'OFFLINE_SCOPE','Offline imports may contain only practice drafts from their declared lesson. Controlled/fresh tasks are excluded.');
  const legacyMap=new Map<string,string>();
  if(p.id==='independent-engineer')for(const task of p.tasks){const match=/^ie\.task\.original\.(\d{3})\.(\d{2})$/.exec(task.id);if(match)legacyMap.set(`${Number(match[1])}-${Number(match[2])-1}`,task.id);}
  if(native&&root.programmeId!==p.id)throw new ApiError(400,'IMPORT_PROGRAMME_MISMATCH','Import only matching programme records. Other programme exports remain recoverable separately.');
  if(!native&&(!source.attempts||typeof source.attempts!=='object'||Array.isArray(source.attempts)))throw new ApiError(400,'IMPORT_INVALID','Use a native programme export or the original V3 learning-record export.');
  const candidates=native?object(source.drafts):object(source.attempts),mapped:{taskId:string;answer:string;reasoning:string;verification:string;referenceClaimed:boolean}[]=[],conflicts:string[]=[],unknown:string[]=[];
  for(const [key,value] of Object.entries(candidates)){
    const id=native?key:p.library?.importMap?.[key]??legacyMap.get(key),v=object(value);
    const task=p.tasks.find(t=>t.id===id);
    if(!id||!task||task.releasePolicy==='reviewed-source'){unknown.push(key);continue;}
    const answer=text(native?v.answer:v.text,12000),reasoning=text(v.reasoning,6000),verification=text(v.verification,6000);
    if(native&&([v.reasoning,v.verification].some(value=>value!==undefined&&(typeof value!=='string'||value.length>6000)))){unknown.push(key);continue;}
    if(!answer){unknown.push(key);continue;}
    if(s.drafts[id]&&(s.drafts[id].answer||s.drafts[id].reasoning||s.drafts[id].verification)){conflicts.push(id);continue;}
    mapped.push({taskId:id,answer,reasoning,verification,referenceClaimed:native?object(object(source.exposure)[id]).reference===true:v.solution===true});
  }
  const bookmarks=Array.isArray(source.bookmarks)?source.bookmarks.map(value=>native?value:typeof value==='number'?`ie.lesson.${String(value).padStart(3,'0')}`:null).filter((value):value is string=>typeof value==='string'&&p.lessons.some(l=>l.id===value)):[];
  const journalEntries = Array.isArray(source.journal) ? source.journal.map(item => {
    const entry = object(item);
    const lesson = native && root.version === p.version ? p.lessons.find(l => l.id === entry.lessonId) : undefined;
    const task = lesson && p.tasks.find(t => t.id === entry.taskId && t.lessonId === lesson.id && t.policy !== 'controlled' && !t.transferFor);
    return { text: text(entry.text,6000), ...(lesson && {lessonId:lesson.id}), ...(task && {taskId:task.id}) };
  }).filter(entry => entry.text) : [];
  const journal = journalEntries.map(entry => entry.text);
  const retainedJournal=Array.isArray(source.journal)?source.journal.length-journal.length:0;
  return {fingerprint:createHash('sha256').update(JSON.stringify([p.id,p.version,raw,mapped,conflicts,bookmarks,journalEntries,s.bookmarks,s.journal,s.preferences])).digest('hex'),format:offline?'offline-unassessed':native?'native-export':'legacy-v3',mapped,conflicts,unknown,bookmarks,journal,journalEntries,retainedJournal,
    message:'Merge missing drafts, union known bookmarks and append journal text. Existing drafts win conflicts. Imported attempts, exposure claims, grades, reviews, dates and preferences remain untrusted in the retained original; no evaluation, study or competency credit is imported.'};
}
export function applyRecordImport(p:ProgrammeDefinition,s:ProgrammeState,body:Record<string,unknown>){
  const preview=importPreview(p,s,body.data);
  if(body.consent!==true||body.fingerprint!==preview.fingerprint)throw new ApiError(409,'IMPORT_PREVIEW_REQUIRED','Review a fresh import preview and explicitly consent. Existing work is retained.');
  if((s.importRecoveries?.length??0)>=3)throw new ApiError(409,'IMPORT_RECOVERY_LIMIT','Three originals are retained. Export your account records before importing additional backups.');
  for(const row of preview.mapped){s.drafts[row.taskId]={answer:row.answer,reasoning:row.reasoning,verification:row.verification,savedAt:new Date().toISOString()};s.exposure[row.taskId]={...s.exposure[row.taskId],imported:true,reference:Boolean(s.exposure[row.taskId]?.reference||row.referenceClaimed)};}
  s.bookmarks=[...new Set([...(s.bookmarks??[]),...preview.bookmarks])];s.journal??=[];
  if(s.journal.length+preview.journal.length>1000)throw new ApiError(409,'JOURNAL_CAPACITY','Import would exceed the 1,000-entry journal limit. Keep the original file; nothing was applied.');
  s.journal.push(...preview.journalEntries.map(entry=>({id:randomUUID(),...entry,createdAt:new Date().toISOString(),provenance:'Imported unverified text; original dates retained only in recovery'})));
  s.importRecoveries??=[];s.importRecoveries.push({id:randomUUID(),fingerprint:preview.fingerprint,importedAt:new Date().toISOString(),summary:preview.message});
  return {importedDrafts:preview.mapped.length,conflictsRetained:preview.conflicts.length,unknownRetained:preview.unknown.length,message:preview.message};
}
