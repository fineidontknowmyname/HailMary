import { Router } from 'express';
import { createHash, randomUUID } from 'node:crypto';
import type { AuthenticatedRequest } from '../types/express';
import type { CoursePlan, ProviderSection, ReviewedModule } from '@hailmary/types/src/courseBuilder';
import { requireAuth } from '../middleware/auth';
import { ApiError, catchAsync } from '../middleware/errorHandler';
import { supabase } from '../lib/supabase';
import { evidenceRpc } from '../services/evidenceRpc';
import { inputText } from '../learning/programmes';
import { assets, checkProviderLink, composeCourse, courseConfig, currentReview, isUuid, sourceDefinition, sourceUsable, staffAccess, validateAsset } from '../learning/courseBuilder';
import { sameAssessment } from '../learning/teachingCorrections';
import { isDeepStrictEqual } from 'node:util';
import { validateLibrary } from '../learning/programmeRecords';
import { objectiveSkill } from '../learning/competencies';

const router=Router();
const id=(value:unknown)=>{if(!isUuid(value))throw new ApiError(400,'VALIDATION_ERROR','Use a valid identifier.');return value;};
router.get('/catalog',catchAsync(async (_req,res)=>{
  const available=(await assets()).filter(a=>a.kind!=='programme');
  const versions=new Map(available.map(a=>[JSON.stringify([a.payload.sourceProgrammeId,a.payload.sourceVersion]),a.payload]));
  const definitions=new Map(await Promise.all(Array.from(versions,async ([key,source])=>{
    try { return [key,await sourceDefinition(source.sourceProgrammeId,source.sourceVersion)] as const; }
    catch { return [key,null] as const; }
  })));
  const items=available.map(asset=>{
    const mapping=asset.payload as ReviewedModule|ProviderSection;
    const source=definitions.get(JSON.stringify([mapping.sourceProgrammeId,mapping.sourceVersion]));
    const skills=source?.objectives.flatMap(objective=>{
      if(!mapping.objectiveIds.includes(objective.id)||!source.tasks.some(task=>mapping.taskIds.includes(task.id)&&task.objectiveIds.includes(objective.id)))return [];
      const skill=objectiveSkill(source,objective);
      return skill?[skill.id]:[];
    })??[];
    return {...asset,skillIds:[...new Set(skills)],readyForPlanning:Boolean(source&&(asset.kind==='module'?currentReview(asset):sourceUsable(asset)))};
  });
  res.json({success:true,data:{modules:items.filter(a=>a.kind==='module'),providers:items.filter(a=>a.kind==='section')}});
}));
router.use(requireAuth);
router.get('/plans',catchAsync<AuthenticatedRequest>(async(req,res)=>{const {data,error}=await supabase.from('learning_course_plans').select('*').eq('user_id',req.user.id).order('updated_at',{ascending:false});if(error)throw error;res.json({success:true,data:data??[]});}));
router.post('/preview',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  const b=req.body;if(!b||typeof b!=='object'||Array.isArray(b))throw new ApiError(400,'VALIDATION_ERROR','Send a course configuration.');
  const request=id(b.requestId),config=courseConfig(b.config??{}),fingerprint=createHash('sha256').update(JSON.stringify([b.planId??null,b.revision??-1,config])).digest('hex');
  const {data:saved,error:replayError}=await supabase.from('learning_course_proposals').select('id,plan_id,base_revision,config,preview,applied,fingerprint').eq('user_id',req.user.id).eq('request_id',request).maybeSingle();if(replayError)throw replayError;
  if(saved){if(saved.fingerprint!==fingerprint)throw new ApiError(409,'CONFLICT','Preview request reused for different settings.');res.json({success:true,data:saved});return;}
  let old:CoursePlan|null=null;
  if(b.planId){const {data,error}=await supabase.from('learning_course_plans').select('*').eq('id',id(b.planId)).eq('user_id',req.user.id).maybeSingle();if(error)throw error;if(!data)throw new ApiError(404,'NOT_FOUND','Plan not found.');old=data as CoursePlan;if(!Number.isInteger(b.revision)||b.revision!==old.revision)throw new ApiError(409,'CONFLICT','Plan changed. Reload before previewing.');}
  const all=await assets();const {preview,manifest}=await composeCourse(config,all,old);
  const {data,error}=await supabase.from('learning_course_proposals').insert({user_id:req.user.id,request_id:request,fingerprint,plan_id:old?.id??randomUUID(),base_revision:old?.revision??-1,config,preview,manifest}).select('id,plan_id,base_revision,config,preview,applied').single();if(error)throw error;
  res.json({success:true,data});
}));
router.post('/apply',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  const value=await evidenceRpc('apply_course_proposal',{p_user:req.user.id,p_proposal:id(req.body?.proposalId),p_consent:req.body?.consent===true});res.json({success:true,data:value});
}));
router.get('/contributions',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  const {data,error}=await supabase.from('resources').select('id,title,status,curation').eq('submitted_by',req.user.id).order('created_at',{ascending:false}).limit(100);if(error)throw error;
  res.json({success:true,data:(data??[]).map(r=>({id:r.id,title:r.title,status:r.status,note:(r.curation as Record<string,unknown>)?.contributorNote??''}))});
}));
router.use('/review',catchAsync<AuthenticatedRequest>(async(req,_res,next)=>{await staffAccess(req.user.id);next();}));
router.get('/review/queue',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  const access=await staffAccess(req.user.id);
  const [all,{data:resources,error:rError},{data:reports,error:tError},{data:links,error:lError},{data:sources,error:sError}]=await Promise.all([
    assets(),supabase.from('resources').select('id,title,link,status,curation').order('created_at',{ascending:false}).limit(100),
    supabase.from('learning_task_reports').select('id,task_id,content_version,reason,notes,shared_attempt_id,triage_status,reviewer_note,triaged_by,triaged_at,created_at').order('created_at',{ascending:false}).limit(100),
    supabase.from('resource_link_reports').select('id,resource_id,reason,details,status,created_at').order('created_at',{ascending:false}).limit(100),
    supabase.from('learning_programme_versions').select('programme_id,version,manifest').order('created_at',{ascending:false})]);
  for(const error of [rError,tError,lError,sError])if(error)throw error;
  res.json({success:true,data:{access,assets:all,maintenanceFlags:all.filter(a=>a.status==='outdated'||a.status==='published'&&(!currentReview(a)||a.kind==='section'&&!sourceUsable(a))).map(a=>({id:a.id,title:a.payload.title,reason:'Review expired, resource changed/unavailable, or link check needs renewal. Preserve the prior mapping and review a replacement.'})),resources:resources??[],reports:reports??[],linkReports:links??[],sources:(sources??[]).filter(s=>!s.programme_id.startsWith('custom-'))}});
}));
router.post('/review/assets',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  const staff=await staffAccess(req.user.id);if(!staff.can_author)throw new ApiError(403,'FORBIDDEN','Author access required.');
  const kind=inputText(req.body?.kind,20,1),payload=await validateAsset(kind,req.body?.payload);
  const {data,error}=await supabase.from('learning_course_assets').insert({kind,payload,created_by:req.user.id,parent_id:req.body.parentId?id(req.body.parentId):null}).select().single();if(error)throw error;
  res.json({success:true,data});
}));
router.post('/review/sources',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  const staff=await staffAccess(req.user.id);if(!staff.can_author)throw new ApiError(403,'FORBIDDEN','Author access required.');
  const p=req.body?.manifest;
  if(!p||typeof p!=='object'||Array.isArray(p)||Buffer.byteLength(JSON.stringify(p))>1500000||typeof p.id!=='string'||!/^[a-z][a-z0-9-]{2,80}$/.test(p.id)||p.id.startsWith('custom-')||typeof p.version!=='string'||p.version.length>100)throw new ApiError(400,'VALIDATION_ERROR','Send a bounded, uniquely versioned source manifest; learner plans are not public sources.');
  const arrays=['lessons','tasks','objectives','rubrics','modules','placements'];if(arrays.some(key=>!Array.isArray(p[key])||p[key].length>500))throw new ApiError(400,'VALIDATION_ERROR','Include versioned lesson, task, objective, rubric, module and placement records.');
  for(const key of arrays)for(const row of p[key])if(!row||typeof row!=='object'||typeof row.id!=='string'||!/^[a-zA-Z0-9][\w.:-]{0,149}$/.test(row.id)||['constructor','prototype','__proto__'].includes(row.id))throw new ApiError(400,'VALIDATION_ERROR','Use bounded stable record identifiers, excluding reserved object keys.');
  const objects=(rows:{id:string}[])=>new Set(rows.map(r=>r.id));const lessons=objects(p.lessons),objectives=objects(p.objectives),tasks=objects(p.tasks),rubrics=objects(p.rubrics);
  if(arrays.some(key=>objects(p[key]).size!==p[key].length))throw new ApiError(400,'VALIDATION_ERROR','Use unique stable identities within every source record list.');
  if(p.supersedes&&!['minor','substantial'].includes(p.change))throw new ApiError(400,'VALIDATION_ERROR','Classify a replacement source as a minor teaching correction or substantial change.');
  for(const key of ['title','summary','coverage','workload','tools'])inputText(p[key],4000,1);
  if(lessons.size!==p.lessons.length||tasks.size!==p.tasks.length||!lessons.size||!tasks.size)throw new ApiError(400,'VALIDATION_ERROR','Use nonempty, unique stable lesson and task identities.');
  for(const l of p.lessons)if(!Array.isArray(l.teach)||!l.teach.length||!l.example?.answer||!l.guided?.reference||!Array.isArray(l.taskIds)||l.taskIds.some((t:string)=>!tasks.has(t)))throw new ApiError(400,'VALIDATION_ERROR','Each bridge needs real teaching, a separate worked example, guided practice and linked tasks.');
  for(const l of p.lessons)if(l.unitKind!==undefined&&!['orientation','original','arena','case'].includes(l.unitKind)||l.authoringStatus!==undefined&&!['expanded-draft','source-adapted'].includes(l.authoringStatus))throw new ApiError(400,'VALIDATION_ERROR','Use explicit recognized unit kinds and authoring readiness states.');
  for(const l of p.lessons){for(const key of ['title','prerequisites','version'])inputText(l[key],4000,1);if(!Array.isArray(l.objectiveIds)||l.objectiveIds.some((o:string)=>!objectives.has(o))||typeof l.minutes!=='number'||!Number.isFinite(l.minutes)||l.minutes<0||l.minutes>1440)throw new ApiError(400,'VALIDATION_ERROR','Include lesson objectives and a bounded workload estimate.');for(const t of l.teach)inputText(t,12000,1);for(const key of ['problem','answer','verify','mistakes','tradeoff'])inputText(l.example[key],12000,1);if(!Array.isArray(l.example.trace)||!l.example.trace.length)throw new ApiError(400,'VALIDATION_ERROR','Include a worked trace.');for(const t of l.example.trace)inputText(t,4000,1);for(const key of ['prompt','scaffold','reference'])inputText(l.guided[key],12000,1);}
  for(const t of p.tasks)if(!lessons.has(t.lessonId)||!rubrics.has(t.rubricId)||!Array.isArray(t.objectiveIds)||t.objectiveIds.some((o:string)=>!objectives.has(o))||!t.reference||!['sql','pseudocode','reasoning','trace','diagram','code','configuration','project'].includes(t.format)||!Array.isArray(t.preparation)||t.preparation.some((l:string)=>!lessons.has(l)))throw new ApiError(400,'VALIDATION_ERROR','Task teaching, objective, rubric and prerequisite mappings must resolve.');
  for(const t of p.tasks){
    if(t.attemptRequirements&&(typeof t.attemptRequirements.explanation!=='boolean'||typeof t.attemptRequirements.verification!=='boolean'||typeof t.attemptRequirements.guidance!=='string'||!t.attemptRequirements.guidance.trim()||t.attemptRequirements.guidance.length>4000))throw new ApiError(400,'VALIDATION_ERROR','Declare task-specific explanation/verification requirements and learner guidance.');
    if(t.transferFor){const prior=p.tasks.find((v:{id:string})=>v.id===t.transferFor);if(!prior||prior.id===t.id||prior.transferFor||prior.problem===t.problem||t.policy!=='controlled'||!t.objectiveIds.length||t.objectiveIds.some((o:string)=>!prior.objectiveIds.includes(o)))throw new ApiError(400,'VALIDATION_ERROR','A fresh transfer must be a distinct controlled task aligned to a non-transfer practice task and its taught objectives.');}
    if(t.releasePolicy!==undefined&&(t.releasePolicy!=='reviewed-source'||!t.transferFor))throw new ApiError(400,'VALIDATION_ERROR','Reviewed-source release applies only to aligned fresh transfer tasks.');
  }
  for(const t of p.tasks){for(const key of ['title','problem','version','reference','examples'])inputText(t[key],12000,1);if(!Array.isArray(t.hints)||t.hints.some((h:unknown)=>typeof h!=='string')||!['practice','controlled'].includes(t.policy)||!['required','optional','remedial'].includes(t.requirement))throw new ApiError(400,'VALIDATION_ERROR','Include task guidance and explicit requirement/assessment policy.');}
  for(const r of p.rubrics)if(!Array.isArray(r.criteria)||!r.criteria.length||!Array.isArray(r.levels)||!r.levels.length||[...r.criteria,...r.levels].some((c:unknown)=>typeof c!=='string'))throw new ApiError(400,'VALIDATION_ERROR','Provide rubric criteria and performance-level descriptions.');
  for(const o of p.objectives){inputText(o.text,4000,1);if(!Array.isArray(o.taskIds)||o.taskIds.some((t:string)=>!tasks.has(t))||typeof o.required!=='boolean')throw new ApiError(400,'VALIDATION_ERROR','Map objectives to actual tasks and explicit requirements.');}
  for(const m of p.modules){inputText(m.title,4000,1);if(!Array.isArray(m.objectiveIds)||m.objectiveIds.some((o:string)=>!objectives.has(o)))throw new ApiError(400,'VALIDATION_ERROR','Map module objectives.');}
  for(const s of p.placements)if(!['lesson','external-resource','practice','review','project'].includes(s.kind)||!['required','optional','remedial'].includes(s.requirement)||typeof s.why!=='string'||!Array.isArray(s.objectiveIds)||s.objectiveIds.some((o:string)=>!objectives.has(o)))throw new ApiError(400,'VALIDATION_ERROR','Use explicit typed placements with objective mappings.');
  if(p.fixtures!==undefined&&(!Array.isArray(p.fixtures)||p.fixtures.length<1||p.fixtures.length>10||p.fixtures.some((f:Record<string,unknown>)=>!f||!Array.isArray(f.customers)||!Array.isArray(f.orders)||f.customers.length>200||f.orders.length>200)))throw new ApiError(400,'VALIDATION_ERROR','Use bounded, nonempty SQL fixture sets.');
  validateLibrary(p);
  const {data:existing,error:lineageError}=await supabase.from('learning_programme_versions').select('version').eq('programme_id',p.id).limit(1);if(lineageError)throw lineageError;
  if(existing?.length&&!p.supersedes)throw new ApiError(400,'VERSION_LINEAGE_REQUIRED','Declare the superseded source version. Original snapshots remain immutable.');
  if(p.supersedes){
    const {data:old,error:oldError}=await supabase.from('learning_programme_versions').select('manifest').eq('programme_id',p.id).eq('version',inputText(p.supersedes,100,1)).maybeSingle();if(oldError)throw oldError;if(!old)throw new ApiError(400,'VERSION_LINEAGE_REQUIRED','Superseded snapshot not found.');
    if(p.change==='minor'&&!sameAssessment(old.manifest,p))throw new ApiError(400,'SUBSTANTIAL_CHANGE','Assessment, objective, preparation or rubric changes are substantial and require an explicit new-version choice. Minor updates may only correct teaching/example text.');
    for(const key of ['tasks','rubrics','objectives'])for(const row of p[key]){const previous=old.manifest[key].find((r:{id:string})=>r.id===row.id);if(previous&&!isDeepStrictEqual(previous,row)&&previous.version===row.version)throw new ApiError(400,'RECORD_VERSION_REQUIRED',`Changed ${key} records require a new record version.`);}
  }
  const {error}=await supabase.from('learning_programme_versions').insert({programme_id:p.id,version:p.version,manifest:{...p,courseSources:undefined,teachingCorrections:undefined,publicationStatus:undefined,reviewStatus:'Author draft; human review and publication pending.'}});if(error)throw error;
  res.json({success:true,data:{saved:true,status:'draft',message:'Source snapshot saved. Create a scoped module review record before it is eligible for course composition.'}});
}));
router.post('/review/assets/:id',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  const assetId=id(req.params.id),action=inputText(req.body?.action,30,1),all=await assets(),asset=all.find(a=>a.id===assetId);if(!asset)throw new ApiError(404,'NOT_FOUND','Asset not found.');
  if(!Number.isInteger(req.body.revision)||req.body.revision<0)throw new ApiError(400,'VALIDATION_ERROR','Send the saved asset revision.');
  let cleanPayload:unknown=asset.payload;
  if(['edit','submit','approve','publish'].includes(action))cleanPayload=await validateAsset(asset.kind,action==='edit'?req.body.payload:asset.payload);
  if(action==='publish'&&asset.kind==='module'){
    const m=asset.payload as ReviewedModule;
    for(const dependency of [...m.prerequisiteModules,...m.requiredSections])if(dependency===assetId||!all.some(a=>a.id===dependency&&currentReview(a)))throw new ApiError(409,'COVERAGE_GAP','Publish reviewed prerequisites and required sections first.');
  }
  const data=await evidenceRpc('transition_course_asset',{p_actor:req.user.id,p_id:assetId,p_revision:req.body.revision,p_action:action,p_payload:cleanPayload,p_note:inputText(req.body.note??'',4000),p_attested:req.body.attested===true});
  res.json({success:true,data});
}));
router.post('/review/check-link/:id',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  const a=(await assets()).find(a=>a.id===id(req.params.id));if(!a||a.kind!=='section')throw new ApiError(404,'NOT_FOUND','Provider section not found.');
  const result=await checkProviderLink((a.payload as ProviderSection).url);
  const {error}=await supabase.from('learning_asset_health').upsert({asset_id:a.id,...result,checked_at:new Date().toISOString()},{onConflict:'asset_id'});if(error)throw error;res.json({success:true,data:result});
}));
router.post('/review/resources/:id',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  await staffAccess(req.user.id,true);if(!['approved','rejected','pending'].includes(req.body?.status))throw new ApiError(400,'VALIDATION_ERROR','Choose a resource status.');
  const {data:old,error:readError}=await supabase.from('resources').select('curation').eq('id',id(req.params.id)).maybeSingle();if(readError)throw readError;if(!old)throw new ApiError(404,'NOT_FOUND','Resource not found.');
  const curation={...(old.curation as object),contributorNote:inputText(req.body.note,2000,1),reviewer:req.user.id,reviewedAt:new Date().toISOString()};
  const {error}=await supabase.from('resources').update({status:req.body.status,curation}).eq('id',req.params.id);if(error)throw error;res.json({success:true,data:{reviewed:true}});
}));
router.post('/review/reports/:id',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  await staffAccess(req.user.id,true);if(!['received','investigating','resolved','deferred'].includes(req.body?.status))throw new ApiError(400,'VALIDATION_ERROR','Choose a report status.');
  const {error}=await supabase.from('learning_task_reports').update({triage_status:req.body.status,reviewer_note:inputText(req.body.note,2000,1),triaged_by:req.user.id,triaged_at:new Date().toISOString()}).eq('id',id(req.params.id));if(error)throw error;
  res.json({success:true,data:{triaged:true}});
}));
router.post('/review/link-reports/:id',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  await staffAccess(req.user.id,true);if(!['received','resolved','dismissed'].includes(req.body?.status))throw new ApiError(400,'VALIDATION_ERROR','Choose a link report status.');
  const {error}=await supabase.from('resource_link_reports').update({status:req.body.status,reviewer_note:inputText(req.body.note,2000,1),triaged_by:req.user.id,triaged_at:new Date().toISOString()}).eq('id',id(req.params.id));if(error)throw error;
  res.json({success:true,data:{triaged:true,message:'Triage does not approve a replacement mapping or alter learner evidence.'}});
}));
router.get('/review/reports/:id/shared-attempt',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  await staffAccess(req.user.id,true);
  const {data:report,error}=await supabase.from('learning_task_reports').select('user_id,shared_attempt_id').eq('id',id(req.params.id)).maybeSingle();if(error)throw error;
  if(!report?.shared_attempt_id)throw new ApiError(403,'SHARING_NOT_AUTHORIZED','The learner did not share an attempt. Drafts and unrelated work remain private.');
  const {data,error:aError}=await supabase.from('learning_attempt_records').select('body').eq('id',report.shared_attempt_id).eq('user_id',report.user_id).maybeSingle();if(aError)throw aError;res.json({success:true,data:data?.body??null});
}));
export default router;
