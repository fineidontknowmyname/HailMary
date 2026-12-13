import { Router } from 'express';
import { PortfolioController } from '../controllers/portfolio.controller';
import { showcaseChoices, showcaseCandidates } from '../learning/evidenceShowcase';
import { ApiError, catchAsync } from '../middleware/errorHandler';
import { supabase } from '../lib/supabase';
import type { AuthenticatedRequest } from '../types/express';
import { requireAuth } from '../middleware/auth';

const router = Router();

router.get('/preview/current', requireAuth, PortfolioController.preview);
router.get('/showcase/current', requireAuth, catchAsync<AuthenticatedRequest>(async(req,res)=>{
  res.set('Cache-Control','no-store');
  res.json({success:true,data:await showcaseChoices(req.user.id)});
}));
router.post('/showcase/current', requireAuth, catchAsync<AuthenticatedRequest>(async(req,res)=>{
  res.set('Cache-Control','no-store');
  const {key,target,enabled}=req.body??{};
  if(typeof key!=='string'||!/^([a-f0-9]{64})$/.test(key)||!['portfolio','resume'].includes(target)||typeof enabled!=='boolean')throw new ApiError(400,'VALIDATION_ERROR','Choose a specific evidence item and publication target.');
  if(enabled){
    const candidate=(await showcaseCandidates(req.user.id)).find(c=>c.key===key);
    if(!candidate||!(target==='portfolio'?candidate.portfolioEligible:candidate.resumeEligible))throw new ApiError(409,'EVIDENCE_UNAVAILABLE','Current supported evidence is required. For projects, enable the corresponding project sync first.');
    const {error}=await supabase.from('learning_showcase_selections').upsert({user_id:req.user.id,claim_key:key,target},{onConflict:'user_id,claim_key,target',ignoreDuplicates:true});if(error)throw error;
  }else{
    const {error}=await supabase.from('learning_showcase_selections').delete().eq('user_id',req.user.id).eq('claim_key',key).eq('target',target);if(error)throw error;
  }
  res.json({success:true,data:{saved:true}});
}));
router.get('/:username', PortfolioController.getPublicPortfolio);

export default router;
