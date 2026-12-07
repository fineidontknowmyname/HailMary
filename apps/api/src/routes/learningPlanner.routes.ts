import { Router } from 'express';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
const courseCatalogue:unknown = JSON.parse(readFileSync(require.resolve('@hailmary/types/course-catalogue.json'),'utf8'));
import { requireAuth } from '../middleware/auth';
import { ApiError, catchAsync } from '../middleware/errorHandler';
import type { AuthenticatedRequest } from '../types/express';
import { supabase } from '../lib/supabase';
import { evidenceRpc } from '../services/evidenceRpc';
import { isUuid } from '../learning/courseBuilder';
import { validatePlanner } from '../learning/planner';

const router=Router();
router.get('/catalogue',(_req,res)=>res.json({success:true,data:courseCatalogue}));
router.use(requireAuth);
router.use((_req,res,next)=>{res.set('Cache-Control','no-store');next();});
router.get('/',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  const {data,error}=await supabase.from('learning_planners').select('revision,state').eq('user_id',req.user.id).maybeSingle();
  if(error)throw error;
  res.json({success:true,data:data?{...data,revision:Number(data.revision)}:{revision:0,state:{wishlist:[],blocks:[],weeklyMinutes:240}}});
}));
router.post('/',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  const b=req.body;
  if(!b||!isUuid(b.requestId)||!Number.isSafeInteger(b.revision)||b.revision<0)throw new ApiError(400,'VALIDATION_ERROR','Send a saved revision and request identifier.');
  const state=validatePlanner(b.state),fingerprint=createHash('sha256').update(JSON.stringify([b.revision,state])).digest('hex');
  const data=await evidenceRpc('save_learning_planner',{p_user:req.user.id,p_revision:b.revision,p_request:b.requestId,p_fingerprint:fingerprint,p_state:state});
  res.json({success:true,data});
}));
export default router;
