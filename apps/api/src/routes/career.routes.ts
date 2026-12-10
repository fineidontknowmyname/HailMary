import { Router } from 'express';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { AuthenticatedRequest } from '../types/express';
import type { Enrollment, ProgrammeDefinition } from '@hailmary/types/src/programmes';
import type { CareerState } from '@hailmary/types/src/career';
import { requireAuth } from '../middleware/auth';
import { ApiError, catchAsync } from '../middleware/errorHandler';
import { supabase } from '../lib/supabase';
import { evidenceRpc } from '../services/evidenceRpc';
import { isUuid } from '../learning/courseBuilder';
import { publicProgramme } from '../learning/programmes';
import { projectBrief } from '../learning/connections';
import { careerGaps, careerState } from '../learning/career';
import { competencyEvidence, objectiveSkill } from '../learning/competencies';
const router=Router();
const emptyCareerState=():CareerState=>({role:'',jd:'',sourceUrl:'',requirements:[],applications:[]});
const authored=JSON.parse(readFileSync(path.join(__dirname,'../learning/engineering-career-sources.json'),'utf8')) as {sources:{id:string;title:string;url:string;checkedAt:string;scope:string}[];programmes:ProgrammeDefinition[]};
router.get('/catalogue',(_req,res)=>res.json({success:true,data:{sources:authored.sources,programmes:authored.programmes.map(programme=>publicProgramme(programme)),briefs:authored.programmes.flatMap(p=>p.tasks.filter(t=>t.format==='project').map(t=>projectBrief(p,t.id))),discovery:{enabled:false,reason:'Live opportunity discovery requires a maintained source review and freshness operation. Save and check an official source yourself; no listing here is platform-verified.'},release:'Author drafts. Phase 8 gates, human curriculum/setup review and a separate observed flagship implementation/defense pilot remain open.'}}));
router.use(requireAuth);
router.use((_req,res,next)=>{res.set('Cache-Control','no-store');next();});
async function mine(user:string){const {data,error}=await supabase.from('learning_career_workspaces').select('revision,state').eq('user_id',user).maybeSingle();if(error)throw error;return data?{revision:Number(data.revision),state:data.state}:{revision:0,state:emptyCareerState()};}
async function records(user:string){const {data:enrollments,error}=await supabase.from('learning_enrollments').select('id,user_id,programme_id,version,state,revision,archived_at,updated_at').eq('user_id',user).is('archived_at',null).order('updated_at',{ascending:false});if(error)throw error;
 return Promise.all((enrollments??[]).map(async e=>{const {data,error:pError}=await supabase.from('learning_programme_versions').select('manifest').eq('programme_id',e.programme_id).eq('version',e.version).single();if(pError)throw pError;return {enrollment:e as Enrollment,programme:data.manifest as ProgrammeDefinition};}));}
router.get('/mine', catchAsync<AuthenticatedRequest>(async (req, res) => {
  const [workspace, owned] = await Promise.all([mine(req.user.id), records(req.user.id)]);
  const now = Date.now();
  const objectives = owned.flatMap(({ enrollment, programme }) => programme.objectives.map(objective => ({
    programmeId: programme.id, objectiveId: objective.id, title: `${programme.title}: ${objective.text}`,
    version: enrollment.version, skillId: objectiveSkill(programme, objective)?.id,
  })));
  const competencies = owned.flatMap(({ enrollment, programme }) => competencyEvidence(enrollment, programme, now));
  res.json({ success: true, data: { ...workspace, gaps: careerGaps(workspace.state, owned, now), objectives, competencies } });
}));
router.post('/save',catchAsync<AuthenticatedRequest>(async(req,res)=>{const b=req.body;if(!isUuid(b?.requestId)||!Number.isSafeInteger(b?.revision)||b.revision<0||b.consent!==true)throw new ApiError(400,'VALIDATION_ERROR','Review the private draft and confirm saving with a valid revision.');
 const state=careerState(b.state),fingerprint=createHash('sha256').update(JSON.stringify({revision:b.revision,state})).digest('hex');
 // Only the server derives evidence. Client-supplied claims and grades are discarded by validation.
 const result=await evidenceRpc('save_learning_career',{p_user:req.user.id,p_revision:b.revision,p_request:b.requestId,p_fingerprint:fingerprint,p_state:state});
 res.json({success:true,data:{revision:Number(result.revision),replayed:!result.state}});
}));
export default router;
