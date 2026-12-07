import { Router } from 'express';
import { createHash } from 'node:crypto';
import type { AuthenticatedRequest } from '../types/express';
import { requireAuth } from '../middleware/auth';
import { ApiError, catchAsync } from '../middleware/errorHandler';
import { isUuid, staffAccess } from '../learning/courseBuilder';
import { inputText } from '../learning/programmes';
import { pilotProtocol, pilotReport, pilotRubric } from '../learning/pilot';
import { supabase } from '../lib/supabase';
import { evidenceRpc } from '../services/evidenceRpc';
const router=Router();
router.get('/protocol',(_req,res)=>{res.set('Cache-Control','no-store');res.json({success:true,data:{...pilotProtocol,open:process.env.LEARNING_PILOT_OPEN==='true'}});});
router.use(requireAuth);router.use((_req,res,next)=>{res.set('Cache-Control','no-store');next();});
router.get('/mine',catchAsync<AuthenticatedRequest>(async(req,res)=>{const results=await Promise.all([supabase.from('learning_pilot_consents').select('*').eq('user_id',req.user.id).eq('protocol',pilotProtocol.id).maybeSingle(),supabase.from('learning_pilot_observations').select('*').eq('user_id',req.user.id).order('created_at',{ascending:false}).limit(100),supabase.from('learning_pilot_reviews').select('*').eq('user_id',req.user.id).order('created_at',{ascending:false}).limit(100)]);for(const r of results)if(r.error)throw r.error;res.json({success:true,data:{consent:results[0].data,reports:results[1].data??[],reviews:results[2].data??[]}});}));
router.get('/review/queue',catchAsync<AuthenticatedRequest>(async(req,res)=>{await staffAccess(req.user.id,true);const {data:consents,error}=await supabase.from('learning_pilot_consents').select('id,experience,consent_at,withdrawn_at,share').eq('share',true).is('withdrawn_at',null);if(error)throw error;const {data:reports,error:rError}=await supabase.from('learning_pilot_observations').select('*').eq('shared',true).order('created_at',{ascending:false}).limit(100);if(rError)throw rError;res.json({success:true,data:(reports??[]).flatMap(r=>{const c=consents?.find(c=>c.id===r.consent_id);return c?[{...r,participant:c}]:[]})});}));
router.post('/actions',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  const b=req.body;if(!b||!isUuid(b.requestId)||b.consent!==true)throw new ApiError(400,'CONSENT_REQUIRED','Review and explicitly confirm the pilot action.');
  const action=inputText(b.action,20,1);let payload:Record<string,unknown>;
  if(['join','report'].includes(action)&&process.env.LEARNING_PILOT_OPEN!=='true')throw new ApiError(409,'PILOT_PAUSED','New pilot participation and reports are paused. Existing reports, withdrawal and erasure remain available.');
  if(action==='join'){if(b.protocol!==pilotProtocol.id||!['beginner','experienced'].includes(b.experience)||typeof b.share!=='boolean')throw new ApiError(400,'VALIDATION_ERROR','Review the protocol, choose experience and explicitly choose reviewer sharing.');payload={protocol:pilotProtocol.id,experience:b.experience,share:b.share};}
  else if(action==='report'){if(!pilotProtocol.followUps.some(s=>s.id===b.session)||typeof b.share!=='boolean')throw new ApiError(400,'VALIDATION_ERROR','Choose a declared session and reviewer-sharing setting.');payload={session:b.session,data:pilotReport(b.data),share:b.share};}
  else if(action==='withdraw'){if(typeof b.erase!=='boolean')throw new ApiError(400,'VALIDATION_ERROR','Choose whether to erase your pilot reports.');payload={erase:b.erase};}
  else if(action==='review'){await staffAccess(req.user.id,true);if(!isUuid(b.observationId)||b.observed!==true)throw new ApiError(400,'OBSERVATION_REQUIRED','Confirm that you directly observed this session. Survey answers alone are not observed outcomes.');payload={observationId:b.observationId,observed:true,rubric:pilotRubric(b.rubric),note:inputText(b.note,6000,12)};}
  else throw new ApiError(400,'VALIDATION_ERROR','Unknown pilot action.');
  const fingerprint=createHash('sha256').update(JSON.stringify([action,payload])).digest('hex');res.json({success:true,data:await evidenceRpc('learning_pilot_action',{p_user:req.user.id,p_request:b.requestId,p_fingerprint:fingerprint,p_action:action,p_payload:payload})});
}));
export default router;
