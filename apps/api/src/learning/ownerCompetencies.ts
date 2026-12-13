import type { Enrollment, ProgrammeDefinition } from '@hailmary/types/src/programmes';
import type { LearnerCompetencies } from '@hailmary/types/src/competencies';
import { supabase } from '../lib/supabase';
import { assets, currentReview } from './courseBuilder';
import { applyTeachingCorrections } from './teachingCorrections';
import { competencyEvidence } from './competencies';

export async function enrolledProgrammeDefinition(enrollment: Enrollment): Promise<ProgrammeDefinition> {
  const { data, error } = await supabase.from('learning_programme_versions').select('manifest').eq('programme_id',enrollment.programme_id).eq('version',enrollment.version).single();
  if (error) throw error;
  const all=await assets(),p=await applyTeachingCorrections(data.manifest as ProgrammeDefinition,all);
  const approved=all.find(a=>a.kind==='programme'&&currentReview(a)&&'sourceProgrammeId'in a.payload&&a.payload.sourceProgrammeId===p.id&&a.payload.sourceVersion===p.version);
  if(approved){p.publicationStatus='published';p.reviewStatus=`Human review recorded ${approved.reviewed_at}; responsible reviewer ${approved.reviewer_id}. Independent evaluation and learner validation remain separate.`;}
  return p;
}

export async function ownerCompetencies(user: string, now = Date.now()): Promise<LearnerCompetencies> {
  const {data,error}=await supabase.from('learning_enrollments').select('id,user_id,programme_id,version,revision,state,archived_at,updated_at').eq('user_id',user).is('archived_at',null).order('updated_at',{ascending:false});
  if(error)throw error;
  const results=await Promise.allSettled((data??[]).map(async row=>{
    const e={...row,revision:Number(row.revision)} as Enrollment;
    return competencyEvidence(e,await enrolledProgrammeDefinition(e),now).map(item=>({...item,enrollmentId:e.id}));
  }));
  return {items:results.flatMap(result=>result.status==='fulfilled'?result.value:[]),unavailable:results.filter(result=>result.status==='rejected').length};
}
