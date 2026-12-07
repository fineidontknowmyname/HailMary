import { Router } from 'express';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { AuthenticatedRequest } from '../types/express';
import type { Enrollment, ProgrammeDefinition } from '@hailmary/types/src/programmes';
import type { LinkedProject } from '@hailmary/types/src/learningConnections';
import { requireAuth } from '../middleware/auth';
import { ApiError, catchAsync } from '../middleware/errorHandler';
import { supabase } from '../lib/supabase';
import { evidenceRpc } from '../services/evidenceRpc';
import { isUuid, staffAccess } from '../learning/courseBuilder';
import { emptyProjectEvidence, practiceSource, projectBrief, projectEvidence, remediationSections } from '../learning/connections';
import { inputText, publicProgramme } from '../learning/programmes';

const router=Router();
const id=(v:unknown)=>{if(!isUuid(v))throw new ApiError(400,'VALIDATION_ERROR','Use a valid record identifier.');return v;};
const draft=JSON.parse(readFileSync(path.join(__dirname,'../learning/career-practice.json'),'utf8')) as ProgrammeDefinition;
router.get('/catalogue',(_req,res)=>res.json({success:true,data:{programme:publicProgramme(draft),labs:draft.tasks.filter(t=>t.format==='project').map(t=>projectBrief(draft,t.id)),guideLinks:{git:'/tutorials/git-guide.html',docker:'/tutorials/docker-guide.html',mongodb:'/tutorials/mongodb-guide.html',postman:'/tutorials/pstman.html'},mappedSections:remediationSections,limits:'Draft teaching; content review and publication are required for new enrollment. These are bounded patterns, not section-wide aptitude or role competency.'}}));
router.use(requireAuth);
router.use((_req,res,next)=>{res.set('Cache-Control','no-store');next();});
async function ownedProgramme(user:string,enrollmentId:unknown){
  const {data:e,error}=await supabase.from('learning_enrollments').select('id,user_id,programme_id,version,revision,state,archived_at,updated_at').eq('user_id',user).eq('id',id(enrollmentId)).maybeSingle();if(error)throw error;if(!e)throw new ApiError(404,'NOT_FOUND','Enrollment not found.');
  const {data:p,error:pError}=await supabase.from('learning_programme_versions').select('manifest').eq('programme_id',e.programme_id).eq('version',e.version).single();if(pError)throw pError;
  return {enrollment:e as Enrollment,programme:p.manifest as ProgrammeDefinition};
}
router.get('/sources/:enrollmentId',catchAsync<AuthenticatedRequest>(async(req,res)=>{const {enrollment:e,programme:p}=await ownedProgramme(req.user.id,req.params.enrollmentId);const briefs=p.tasks.flatMap(t=>{try{return [projectBrief(p,t.id)];}catch{return [];}});res.json({success:true,data:{archived:Boolean(e.archived_at),briefs}});}));
router.get('/mine',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  const results=await Promise.all([supabase.from('learning_project_links').select('*').eq('user_id',req.user.id).order('created_at',{ascending:false}).limit(100),supabase.from('learning_project_reviews').select('*').eq('user_id',req.user.id).order('created_at',{ascending:false}).limit(200),supabase.from('learning_remediations').select('*').eq('user_id',req.user.id).order('created_at',{ascending:false}).limit(100)]);
  for(const r of results)if(r.error)throw r.error;
  res.json({success:true,data:{projects:(results[0].data??[]).map(r=>({...r,revision:Number(r.revision),shared_revision:r.shared_revision===null?null:Number(r.shared_revision)})),reviews:(results[1].data??[]).map(r=>({...r,revision:Number(r.revision)})),remediations:results[2].data??[]}});
}));
router.get('/projects/:id/history',catchAsync<AuthenticatedRequest>(async(req,res)=>{const {data,error}=await supabase.from('learning_project_history').select('revision,state,created_at').eq('user_id',req.user.id).eq('project_id',id(req.params.id)).order('revision',{ascending:false}).limit(30);if(error)throw error;res.json({success:true,data:data??[]});}));
router.get('/review/queue',catchAsync<AuthenticatedRequest>(async(req,res)=>{await staffAccess(req.user.id,true);const {data,error}=await supabase.from('learning_project_links').select('*').order('created_at',{ascending:false}).limit(100);if(error)throw error;res.json({success:true,data:(data??[]).filter(r=>r.shared_revision!==null&&Number(r.shared_revision)===Number(r.revision)).map(r=>({...r,revision:Number(r.revision),shared_revision:Number(r.shared_revision)}))});}));
router.post('/actions',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  const b=req.body,request=id(b?.requestId),action=inputText(b?.action,40,1);let payload:Record<string,unknown>;
  if(b?.consent!==true)throw new ApiError(400,'CONSENT_REQUIRED','Review the proposed link or evidence sharing and confirm it.');
  const input=Object.fromEntries(['action','enrollmentId','taskId','projectId','revision','state','share','verdict','note','assessmentId','section'].filter(key=>b[key]!==undefined).map(key=>[key,b[key]]));
  const fingerprint=createHash('sha256').update(JSON.stringify(input)).digest('hex');
  const {data:receipt,error:receiptError}=await supabase.from('learning_connection_receipts').select('fingerprint,response').eq('user_id',req.user.id).eq('request_id',request).maybeSingle();if(receiptError)throw receiptError;
  if(receipt){if(receipt.fingerprint!==fingerprint)throw new ApiError(409,'CONFLICT','Request reused for different work.');res.json({success:true,data:receipt.response});return;}
  if(action==='create-project'){
    const {enrollment:e,programme:p}=await ownedProgramme(req.user.id,b.enrollmentId);
    if(e.archived_at)throw new ApiError(409,'ARCHIVED','Choose an active course. Archived work is preserved.');
    payload={enrollmentId:e.id,source:projectBrief(p,inputText(b.taskId,512,1)),state:emptyProjectEvidence()};
  }else if(action==='save-project'){
    if(!Number.isSafeInteger(b.revision)||b.revision<0||typeof b.share!=='boolean')throw new ApiError(400,'VALIDATION_ERROR','Send a saved revision and explicit reviewer-sharing choice.');
    payload={projectId:id(b.projectId),revision:b.revision,state:projectEvidence(b.state),share:b.share};
  }else if(action==='review-project'){
    await staffAccess(req.user.id,true);
    if(!Number.isSafeInteger(b.revision)||b.revision<0||!['supported','revise'].includes(b.verdict))throw new ApiError(400,'VALIDATION_ERROR','Choose a saved evidence version and review outcome.');
    const {data:link,error}=await supabase.from('learning_project_links').select('*').eq('project_id',id(b.projectId)).maybeSingle();if(error)throw error;
    const state=(link as LinkedProject|null)?.state;
    if(b.verdict==='supported'&&(!state?.artifacts.length||!state.defense.trim()||!state.testEvidence.trim()||Object.values(state.milestones).some(m=>!m.done||!m.note.trim())))throw new ApiError(400,'EVIDENCE_REQUIRED','Support requires linked artifacts, test evidence, a defense and documented milestones. Workflow status alone is insufficient.');
    payload={projectId:id(b.projectId),revision:b.revision,verdict:b.verdict,note:inputText(b.note,6000,12)};
  }else if(action==='remediation'){
    const section=inputText(b.section,30,1);if(!remediationSections.includes(section))throw new ApiError(400,'MAPPING_UNAVAILABLE','This section has no authored remedial mapping yet. No equivalent skill credit is assumed.');
    payload={assessmentId:id(b.assessmentId),section,source:practiceSource};
  }else throw new ApiError(400,'VALIDATION_ERROR','Unknown connection action.');
  res.json({success:true,data:await evidenceRpc('learning_connection_action',{p_user:req.user.id,p_request:request,p_fingerprint:fingerprint,p_action:action,p_payload:payload})});
}));
export default router;
