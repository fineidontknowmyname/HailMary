import { supabase } from '../lib/supabase';
import { ApiError, catchAsync } from '../middleware/errorHandler';
import type { AuthenticatedRequest } from '../types/express';
import type { ProgrammeDefinition, ProgrammeState } from '@hailmary/types/src/programmes';
import { isProtectedTask } from './reviewPolicy';

// Apply this to the general AI routes as well: a different endpoint must not
// bypass an active programme checkpoint or unaided reconstruction.
export async function assertLearningAiAllowed(owner:string){
  const {data,error,count}=await supabase.from('learning_enrollments').select('programme_id,version,state,archived_at',{count:'exact'}).eq('user_id',owner);
  if(error)throw error;
  if(typeof count!=='number'||count>(data??[]).length)throw new ApiError(503,'AI_POLICY_UNAVAILABLE','AI policy could not inspect all active learning records. Built-in learning remains available.');
  for(const record of data??[]){
    if(record.archived_at)continue;
    const state=record.state as ProgrammeState;
    if(Object.values(state.reconstruction??{}).some(r=>r.status==='active'))throw new ApiError(403,'AI_DISABLED_FOR_ASSESSMENT','End unaided reconstruction before requesting AI assistance.');
    if(state.resume?.stage!=='attempt'||!state.resume.taskId)continue;
    const {data:source,error:sourceError}=await supabase.from('learning_programme_versions').select('manifest').eq('programme_id',record.programme_id).eq('version',record.version).maybeSingle();
    if(sourceError)throw sourceError;
    const task=(source?.manifest as ProgrammeDefinition|undefined)?.tasks.find(t=>t.id===state.resume!.taskId);
    if(!task)throw new ApiError(503,'AI_POLICY_UNAVAILABLE','Pinned assessment rules are unavailable. AI assistance is paused; saved learning remains available.');
    if(isProtectedTask(task))throw new ApiError(403,'AI_DISABLED_FOR_ASSESSMENT','AI assistance is disabled during a controlled task. Return to the lesson to end checkpoint mode.');
  }
  // Match the objective assessment's submission grace period.
  const graceCutoff = new Date(Date.now() - 15000).toISOString();
  const { data: attempts, error: attemptError } = await supabase.from('assessment_attempts').select('id')
    .eq('user_id', owner).eq('kind', 'mcq').eq('status', 'open').gte('expires_at', graceCutoff).limit(1);
  if (attemptError) throw attemptError;
  if (attempts?.length) throw new ApiError(403, 'AI_DISABLED_FOR_ASSESSMENT', 'AI assistance is paused until your timed assessment is submitted or expires.');
}

export const enforceLearningAiPolicy = catchAsync<AuthenticatedRequest>(async (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  await assertLearningAiAllowed(req.user.id);
  next();
});
