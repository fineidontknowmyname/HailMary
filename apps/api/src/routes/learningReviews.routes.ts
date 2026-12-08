import { Router } from 'express';
import type { AuthenticatedRequest } from '../types/express';
import type { ProgrammeDefinition } from '@hailmary/types/src/programmes';
import { requireAuth } from '../middleware/auth';
import { catchAsync, ApiError } from '../middleware/errorHandler';
import { supabase } from '../lib/supabase';
import { evidenceRpc } from '../services/evidenceRpc';
import { isUuid, staffAccess } from '../learning/courseBuilder';
import { inputText } from '../learning/programmes';
const router=Router();router.use(requireAuth);
function id(value:unknown){if(!isUuid(value))throw new ApiError(400,'VALIDATION_ERROR','Use a valid record identifier.');return value;}
router.get('/mine',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  const {data,error}=await supabase.from('learning_review_requests').select('*').eq('user_id',req.user.id).order('created_at',{ascending:false}).limit(100);if(error)throw error;
  res.set('Cache-Control','no-store').json({success:true,data:data??[]});
}));
router.get('/queue',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  await staffAccess(req.user.id,true);
  const {data,error}=await supabase.from('learning_review_requests').select('*').order('created_at',{ascending:false}).limit(100);if(error)throw error;
  res.set('Cache-Control','no-store').json({success:true,data:data??[]});
}));
router.post('/request',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  const data=await evidenceRpc('learning_attempt_review',{p_actor:req.user.id,p_request:id(req.body?.requestId),p_action:'request',p_payload:{enrollmentId:id(req.body?.enrollmentId),attemptId:id(req.body?.attemptId),note:inputText(req.body?.note,3000,1)}});
  res.set('Cache-Control','no-store').json({success:true,data});
}));
router.get('/:id',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  const {data:request,error}=await supabase.from('learning_review_requests').select('*').eq('id',id(req.params.id)).maybeSingle();if(error)throw error;
  if(!request)throw new ApiError(404,'NOT_FOUND','Review request not found.');
  const owner=request.user_id===req.user.id;if(!owner)await staffAccess(req.user.id,true);
  const {data:enrollment,error:eError}=await supabase.from('learning_enrollments').select('programme_id,version').eq('id',request.enrollment_id).eq('user_id',request.user_id).single();if(eError)throw eError;
  const [{data:attempt,error:aError},{data:source,error:sError},{data:decisions,error:dError}]=await Promise.all([
    supabase.from('learning_attempt_records').select('body').eq('id',request.attempt_id).eq('user_id',request.user_id).eq('enrollment_id',request.enrollment_id).single(),
    supabase.from('learning_programme_versions').select('manifest').eq('programme_id',enrollment.programme_id).eq('version',enrollment.version).single(),
    supabase.from('learning_review_decisions').select('*').eq('request_id',request.id).order('created_at',{ascending:false})]);
  for(const failure of [aError,sError,dError])if(failure)throw failure;
  if(!source||!attempt)throw new ApiError(409,'REVIEW_CONTEXT_MISSING','Pinned review context is unavailable.');
  const p=source.manifest as ProgrammeDefinition,task=p.tasks.find(t=>t.id===attempt.body.taskId&&t.version===attempt.body.taskVersion);
  if(!task)throw new ApiError(409,'REVIEW_CONTEXT_MISSING','Pinned task is unavailable; no review credit can be awarded.');
  res.set('Cache-Control','no-store').json({success:true,data:{request,attempt:attempt.body,task:{id:task.id,title:task.title,problem:task.problem,transferFor:task.transferFor,...(!owner?{reference:task.reference}:{})},rubric:p.rubrics.find(r=>r.id===task.rubricId),decisions:decisions??[]}});
}));
router.post('/:id/:action',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  const action=req.params.action;if(!['decide','dispute'].includes(action))throw new ApiError(400,'VALIDATION_ERROR','Unknown review action.');
  const b=req.body;if(!Number.isInteger(b?.revision)||b.revision<0)throw new ApiError(400,'VALIDATION_ERROR','Send the current review revision.');
  let payload:Record<string,unknown>={revision:b.revision,note:inputText(b.note,4000,action==='decide'?12:1)};
  if(action==='decide'){
    await staffAccess(req.user.id,true);
    if(!['supported','revise'].includes(b.verdict)||!Array.isArray(b.criteria)||b.criteria.length>100||b.criteria.some((c:Record<string,unknown>)=>!c||typeof c.criterion!=='string'||c.criterion.length>4000||typeof c.met!=='boolean'))throw new ApiError(400,'VALIDATION_ERROR','Review the actual rubric criteria.');
    payload={...payload,decisionId:id(b.decisionId),verdict:b.verdict,criteria:b.criteria.map((c:{criterion:string;met:boolean})=>({criterion:c.criterion,met:c.met})),explanation:b.explanation===true,attested:b.attested===true};
  }
  const data=await evidenceRpc('learning_attempt_review',{p_actor:req.user.id,p_request:id(req.params.id),p_action:action,p_payload:payload});
  res.set('Cache-Control','no-store').json({success:true,data});
}));
export default router;
