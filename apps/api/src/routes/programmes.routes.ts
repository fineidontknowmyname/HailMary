import { Router } from 'express';
import { createHash } from 'node:crypto';
import type { Enrollment, ProgrammeDefinition } from '@hailmary/types/src/programmes';
import type { AuthenticatedRequest } from '../types/express';
import { requireAuth } from '../middleware/auth';
import { ApiError, catchAsync } from '../middleware/errorHandler';
import { supabase } from '../lib/supabase';
import { evidenceRpc } from '../services/evidenceRpc';
import { checklist, evidenceSummary, initialProgrammeState, inputText, programmeTransition, publicProgramme } from '../learning/programmes';
import { assets, currentReview, sourceUsable } from '../learning/courseBuilder';
import type { CourseAsset } from '@hailmary/types/src/courseBuilder';
import { applyTeachingCorrections } from '../learning/teachingCorrections';
import { importPreview } from '../learning/programmeRecords';
import { learningNext } from '../learning/nextActions';
import { connectionChecklist } from '../learning/connectionChecklist';
import { competencyEvidence, objectiveSkill } from '../learning/competencies';
import { programmeFocus } from '../learning/programmeFocus';
import { assertLearningAiAllowed } from '../learning/aiPolicy';
import { aiRateLimit } from '../middleware/aiRateLimit';
import { studioCoach, studioCoachScope, studioLiveAiEnabled } from '../learning/studioCoach';

const router = Router();
const uuid = (v: unknown) => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
async function enrollment(user: string, id: string): Promise<Enrollment> {
  if (!uuid(id)) throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid enrollment identifier.');
  const { data, error } = await supabase.from('learning_enrollments').select('id,user_id,programme_id,version,revision,state,archived_at,updated_at').eq('id',id).eq('user_id',user).maybeSingle();
  if (error) throw error;
  if (!data) throw new ApiError(404, 'NOT_FOUND', 'Enrollment not found.');
  return { ...data, revision: Number(data.revision) } as Enrollment;
}
async function definition(e: Enrollment): Promise<ProgrammeDefinition> {
  const { data, error } = await supabase.from('learning_programme_versions').select('manifest').eq('programme_id',e.programme_id).eq('version',e.version).single();
  if (error) throw error;
  const all=await assets(),p=await applyTeachingCorrections(data.manifest as ProgrammeDefinition,all);
  const approved=all.find(a=>a.kind==='programme'&&currentReview(a)&&'sourceProgrammeId'in a.payload&&a.payload.sourceProgrammeId===p.id&&a.payload.sourceVersion===p.version);
  if(approved){p.publicationStatus='published';p.reviewStatus=`Human review recorded ${approved.reviewed_at}; responsible reviewer ${approved.reviewer_id}. Independent evaluation and learner validation remain separate.`;}
  return p;
}
function limitCursor(value: unknown) {
  if (value === undefined) return null;
  if (typeof value !== 'string' || !/^[1-9]\d{0,15}$/.test(value) || !Number.isSafeInteger(Number(value))) throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid page cursor.');
  return Number(value);
}
function programmeWithSkills(programme: ProgrammeDefinition,enrollment?: Enrollment) {
  const view = publicProgramme(programme,enrollment);
  const skillByObjective=new Map(programme.objectives.map(objective=>[objective.id,objectiveSkill(programme,objective)?.id]));
  return { ...view, objectives: view.objectives.map(objective => ({ ...objective, skillId: skillByObjective.get(objective.id) })) };
}
router.get('/catalog', catchAsync(async (_req,res) => {
  const { data, error } = await supabase.from('learning_programme_versions').select('manifest').order('created_at',{ascending:false});
  if (error) throw error;
  const reviewed=await assets();
  res.json({ success:true, data:(data ?? []).filter(r=>!String(r.manifest.id).startsWith('custom-')).map(r => {const approved=reviewed.find(a=>a.kind==='programme'&&currentReview(a)&&'sourceProgrammeId'in a.payload&&a.payload.sourceProgrammeId===r.manifest.id&&a.payload.sourceVersion===r.manifest.version);return {...programmeWithSkills(r.manifest as ProgrammeDefinition),publicationStatus:approved?'published':'review-required',reviewStatus:approved?`Human review recorded ${approved.reviewed_at}; responsible reviewer ${approved.reviewer_id}. Learner validation and independent competency remain separate.`:r.manifest.reviewStatus};}) });
}));
router.use(requireAuth);
router.use((_req,res,next)=>{res.set('Cache-Control','no-store');next();});
async function nextFor(user:string){
  const {data,error}=await supabase.from('learning_enrollments').select('id,user_id,programme_id,version,revision,state,archived_at,updated_at').eq('user_id',user).is('archived_at',null).order('updated_at',{ascending:false});
  if(error)throw error;
  const warnings:string[]=[];
  const results=await Promise.allSettled((data??[]).map(async row=>{const e={...row,revision:Number(row.revision)} as Enrollment,p=await definition(e),status=await courseStatus(e,p);return {enrollment:e,programme:p,paused:status.paused||status.checks.some(c=>c.required)};}));
  const rows=results.flatMap((r,i)=>{if(r.status==='fulfilled')return [r.value];console.error('[LEARNING_NEXT_UNAVAILABLE]',data?.[i].id,r.reason?.code??r.reason?.message??'UNKNOWN');warnings.push(`Programme ${data?.[i].id}: recommendations unavailable. Existing evidence was not changed.`);return [];});
  const {data:planner,error:plannerError}=await supabase.from('learning_planners').select('state').eq('user_id',user).maybeSingle();
  if(plannerError)warnings.push('Review budget unavailable; using the starter 30-minute budget. Your saved work is retained.');
  return {...learningNext(rows,warnings,Date.now(),planner?.state?.dailyReviewMinutes??30),progressScope:createHash('sha256').update(rows.filter(r=>!r.enrollment.archived_at).map(r=>r.enrollment.id).sort().join(',')).digest('hex')};
}
router.get('/next',catchAsync<AuthenticatedRequest>(async(req,res)=>{res.json({success:true,data:await nextFor(req.user.id)});}));
router.post('/visit',catchAsync<AuthenticatedRequest>(async(req,res)=>{if(!uuid(req.body?.requestId))throw new ApiError(400,'VALIDATION_ERROR','Use a valid visit identifier.');const n=await nextFor(req.user.id);if(n.warnings.some(w=>w.includes('recommendations unavailable')))throw new ApiError(503,'RECOMMENDATIONS_UNAVAILABLE','Visit comparison is unavailable while some programme evidence cannot be read.');const data=await evidenceRpc('record_learning_visit',{p_user:req.user.id,p_request:req.body.requestId,p_snapshot:{at:new Date().toISOString(),studied:n.studied,attempts:n.attempts,scope:n.progressScope}});res.json({success:true,data});}));
router.get('/overview', catchAsync<AuthenticatedRequest>(async (req,res) => {
  const { data, error } = await supabase.from('learning_enrollments').select('id,user_id,programme_id,version,revision,state,archived_at,updated_at').eq('user_id',req.user.id).order('updated_at',{ascending:false});
  if (error) throw error;
  const summaries = await Promise.all((data ?? []).map(async row => { const e = { ...row, revision:Number(row.revision) } as Enrollment; return evidenceSummary(e,await definition(e)); }));
  res.json({success:true,data:summaries});
}));
router.get('/timeline', catchAsync<AuthenticatedRequest>(async (req,res) => {
  const category=req.query.category??'all',enrollmentId=req.query.enrollmentId??null;
  if(typeof category!=='string'||!['all','activity','attempts','assessments','reviews','projects'].includes(category)||(enrollmentId!==null&&!uuid(enrollmentId))){
    throw new ApiError(400,'VALIDATION_ERROR','Choose a valid activity filter.');
  }
  let cursor: {time:string;key:string;category?:string;enrollmentId?:string|null} | null = null;
  if (req.query.cursor !== undefined) {
    try { cursor=JSON.parse(Buffer.from(inputText(req.query.cursor,1000),'base64url').toString()); if (!cursor || !Number.isFinite(Date.parse(cursor.time)) || typeof cursor.key!=='string' || cursor.key.length>150 || (cursor.category??'all')!==category || (cursor.enrollmentId??null)!==enrollmentId) throw Error(); }
    catch { throw new ApiError(400,'VALIDATION_ERROR','Invalid timeline cursor.'); }
  }
  const pageArguments={p_user:req.user.id,p_before:cursor?.time??null,p_key:cursor?.key??null,p_limit:51};
  let rows:{key:string;occurred_at:string}[];
  try {
    rows=await evidenceRpc('learning_timeline_filtered',{...pageArguments,p_category:category,p_enrollment:enrollmentId});
  } catch(error){
    const code=(error as {code?:string}|null)?.code;
    if(category!=='all'||enrollmentId!==null||!['PGRST202','42883'].includes(code??''))throw error;
    rows=await evidenceRpc('learning_timeline',pageArguments);
  }
  const page=rows.slice(0,50), last=page[page.length-1];
  res.json({success:true,data:{items:page,next:rows.length>50?Buffer.from(JSON.stringify({time:last.occurred_at,key:last.key,category,enrollmentId})).toString('base64url'):null}});
}));
router.get('/competencies',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  const {data,error}=await supabase.from('learning_enrollments').select('id,user_id,programme_id,version,revision,state,archived_at,updated_at').eq('user_id',req.user.id).is('archived_at',null).order('updated_at',{ascending:false});
  if(error)throw error;
  const now=Date.now();
  const results=await Promise.allSettled((data??[]).map(async row=>{
    const e={...row,revision:Number(row.revision)} as Enrollment;
    return competencyEvidence(e,await definition(e),now).map(item=>({...item,enrollmentId:e.id}));
  }));
  res.json({success:true,data:{items:results.flatMap(result=>result.status==='fulfilled'?result.value:[]),unavailable:results.filter(result=>result.status==='rejected').length}});
}));
router.post('/enroll', catchAsync<AuthenticatedRequest>(async (req,res) => {
  const b=req.body;
  if (!b || b.consent!==true || !['beginner','upgrader'].includes(b.experience)) throw new ApiError(400,'VALIDATION_ERROR','Choose experience and consent to account storage.');
  const programme=inputText(b.programmeId,100,1), version=inputText(b.version,100,1);
  if(programme.startsWith('custom-')||!programmePublished(programme,version,await assets()))throw new ApiError(409,'PUBLICATION_REQUIRED','This programme is a preview. Human review and publication are required before new enrollment. Existing work remains accessible.');
  const {data,error}=await supabase.from('learning_programme_versions').select('manifest').eq('programme_id',programme).eq('version',version).maybeSingle();
  if(error)throw error; if(!data)throw new ApiError(404,'NOT_FOUND','Programme version not found.');
  const state=initialProgrammeState(inputText(b.goal,1000,1),b.experience);
  const id=await evidenceRpc('enroll_learning_programme',{p_user:req.user.id,p_programme:programme,p_version:version,p_state:state});
  res.json({success:true,data:await enrollment(req.user.id,String(id))});
}));
router.get('/:id', catchAsync<AuthenticatedRequest>(async (req,res) => {
  const e=await enrollment(req.user.id,req.params.id), p=await definition(e);
  res.json({success:true,data:{programme:programmeWithSkills(p,e),...await workspaceState(e,p)}});
}));
router.post('/:id/studio-help', aiRateLimit, catchAsync<AuthenticatedRequest>(async (req,res) => {
  const e=await enrollment(req.user.id,req.params.id),p=await definition(e);
  const scope=studioCoachScope(e,p,req.body??{}),status=await courseStatus(e,p);
  if(status.paused||status.checks.some(check=>check.required&&(!scope.task||check.taskIds.includes(scope.task.id)))) {
    throw new ApiError(409,'COURSE_STEP_BLOCKED','Resume the plan or resolve the required material before requesting Studio coaching.');
  }
  await assertLearningAiAllowed(req.user.id);
  const reply=await studioCoach(req.user.id,p,scope);
  const latest=await enrollment(req.user.id,e.id);
  studioCoachScope(latest,p,req.body);
  await assertLearningAiAllowed(req.user.id);
  res.json({success:true,data:reply});
}));
router.get('/:id/attempts', catchAsync<AuthenticatedRequest>(async (req,res) => {
  await enrollment(req.user.id,req.params.id);
  let query=supabase.from('learning_attempt_records').select('sequence,body').eq('user_id',req.user.id).eq('enrollment_id',req.params.id).order('sequence',{ascending:false}).limit(51);
  const before=limitCursor(req.query.before); if(before)query=query.lt('sequence',before);
  const {data,error}=await query; if(error)throw error;
  const rows=data ?? [],page=rows.slice(0,50);
  res.json({success:true,data:{items:page.map(r=>r.body),next:rows.length>50?page[49].sequence:null}});
}));
router.get('/:id/reports', catchAsync<AuthenticatedRequest>(async (req,res) => {
  await enrollment(req.user.id,req.params.id);
  const taskId=inputText(req.query.taskId,150,1);
  const {data,error}=await supabase.from('learning_task_reports').select('id,task_id,content_version,reason,notes,created_at,triage_status,reviewer_note').eq('user_id',req.user.id).eq('enrollment_id',req.params.id).eq('task_id',taskId).order('created_at',{ascending:false}).limit(50);
  if(error)throw error;
  res.json({success:true,data:data ?? []});
}));
router.get('/:id/export',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  await enrollment(req.user.id,req.params.id);
  const data=await evidenceRpc('export_learning_programme',{p_user:req.user.id,p_enrollment:req.params.id});
  if(!data)throw new ApiError(404,'NOT_FOUND','Enrollment not found.');
  res.json({success:true,data});
}));
router.post('/:id/import-preview',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  const e=await enrollment(req.user.id,req.params.id),p=await definition(e);
  res.json({success:true,data:importPreview(p,e.state,req.body?.data)});
}));
router.get('/:id/notices',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  const e=await enrollment(req.user.id,req.params.id);
  const {data,error}=await supabase.from('learning_task_reports').select('id,task_id,content_version,triage_status,reviewer_note,triaged_at').eq('user_id',req.user.id).eq('enrollment_id',e.id).order('created_at',{ascending:false}).limit(100);if(error)throw error;
  res.json({success:true,data:(data??[]).filter(r=>r.reviewer_note)});
}));
router.post('/:id/actions', catchAsync<AuthenticatedRequest>(async (req,res) => {
  const b=req.body;
  if(!b || !Number.isSafeInteger(b.revision) || b.revision<0 || !uuid(b.requestId) || !b.payload || typeof b.payload!=='object' || Array.isArray(b.payload)) throw new ApiError(400,'VALIDATION_ERROR','Send a revision, request identifier and action payload.');
  const e=await enrollment(req.user.id,req.params.id);
  const action=inputText(b.action,30,1), fingerprint=createHash('sha256').update(JSON.stringify([action,b.payload])).digest('hex');
  const {data:receipt,error:receiptError}=await supabase.from('learning_action_receipts').select('fingerprint,response').eq('user_id',req.user.id).eq('enrollment_id',e.id).eq('request_id',b.requestId).maybeSingle();
  if(receiptError)throw receiptError;
  let saved: { result:unknown };
  if(receipt){
    if(receipt.fingerprint!==fingerprint)throw new ApiError(409,'CONFLICT','Request identifier reused for different work.');
    saved=receipt.response;
  }else{
    if(e.revision!==b.revision)throw new ApiError(409,'CONFLICT','Saved work changed. Keep your draft and reload before retrying.');
    const p=await definition(e), local=['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '');
    if(action==='submit'){
      const status=await courseStatus(e,p);
      if(status.paused||status.checks.some(c=>c.required&&c.taskIds.includes(String(b.payload.taskId))))throw new ApiError(409,'COURSE_STEP_BLOCKED','This course is paused or a required provider step needs review. Your draft and past evidence are retained. Preview a reviewed alternative or resume the plan.');
    }
    const next=await programmeTransition(e,p,action,b.payload,b.requestId,local);
    if(next.report?.sharedAttemptId && !uuid(next.report.sharedAttemptId))throw new ApiError(400,'VALIDATION_ERROR','Choose a valid attempt to share.');
    saved=action==='import-records'
      ?await evidenceRpc('apply_learning_record_import',{p_user:req.user.id,p_enrollment:e.id,p_revision:e.revision,p_request:b.requestId,p_fingerprint:fingerprint,p_state:next.state,p_result:next.result,p_import_id:next.state.importRecoveries!.at(-1)!.id,p_raw:b.payload.data})
      :await evidenceRpc('save_programme_action',{p_user:req.user.id,p_enrollment:e.id,p_revision:e.revision,p_request:b.requestId,p_fingerprint:fingerprint,
        p_state:next.state,p_action:action,p_subject:String(b.payload.taskId ?? b.payload.lessonId ?? ''),p_result:next.result,p_attempt:next.attempt,p_report:next.report,p_archive:next.archive});
  }
  const latest=await enrollment(req.user.id,e.id),p=await definition(latest);
  res.json({success:true,data:{result:saved.result,...await workspaceState(latest,p)}});
}));
export default router;

function programmePublished(programme:string,version:string,all:CourseAsset[]){return all.some(a=>a.kind==='programme'&&currentReview(a)&&'sourceProgrammeId'in a.payload&&a.payload.sourceProgrammeId===programme&&a.payload.sourceVersion===version);}
async function workspaceState(enrollment: Enrollment, programme: ProgrammeDefinition) {
  const [status, rows] = await Promise.all([
    courseStatus(enrollment,programme),
    connectionChecklist(enrollment,checklist(enrollment,programme)),
  ]);
  const blocked = status.checks.filter(check => check.required).flatMap(check => check.taskIds);
  return { enrollment, checklist: [...rows,...status.checks], summary: evidenceSummary(enrollment,programme), studioLiveAi: studioLiveAiEnabled(),
    courseStatus: status, focus: programmeFocus(enrollment,programme,Date.now(),status.paused,blocked) };
}
async function courseStatus(e:Enrollment,p:ProgrammeDefinition){
  const {data,error}=await supabase.from('learning_course_plans').select('id,config').eq('user_id',e.user_id).eq('enrollment_id',e.id).maybeSingle();if(error)throw error;
  const all=p.courseSources?.length?await assets():[];
  const checks=(p.courseSources??[]).flatMap(source=>{const asset=all.find(a=>a.id===source.assetId);if(asset&&sourceUsable(asset))return [];return [{id:'source-'+source.assetId,title:source.title,status:'review pending' as const,href:'/learn/build',why:source.required?'Required provider section needs review/replacement; this mapped task is blocked. Old evidence is retained.':'Optional provider section needs review; it does not block course tasks.',required:source.required,taskIds:source.taskIds}];});
  if(p.id.startsWith('custom-')){
    const modules=all.length?all:await assets();for(const module of p.modules)if(!modules.some(a=>a.id===module.id&&currentReview(a))&&!p.teachingCorrections?.some(c=>c.moduleAssetId===module.id))checks.push({id:'module-'+module.id,title:module.title,status:'review pending',href:'/learn/build',why:'The module needs renewed review. Preserve old work and choose a reviewed route or pause.',required:true,taskIds:p.tasks.filter(t=>t.objectiveIds.some(o=>module.objectiveIds.includes(o))).map(t=>t.id)});
  }
  return {planId:data?.id??null,paused:Boolean(data?.config?.paused),checks};
}
