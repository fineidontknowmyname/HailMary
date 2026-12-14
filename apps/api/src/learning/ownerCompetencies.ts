import type { Enrollment, ProgrammeDefinition } from '@hailmary/types/src/programmes';
import type { LearnerCompetencies } from '@hailmary/types/src/competencies';
import { supabase } from '../lib/supabase';
import { assets, currentReview } from './courseBuilder';
import { applyTeachingCorrections } from './teachingCorrections';
import { competencyEvidence } from './competencies';

export async function enrolledProgrammeDefinition(enrollment: Enrollment, sharedAssets?:Awaited<ReturnType<typeof assets>>): Promise<ProgrammeDefinition> {
  const { data, error } = await supabase.from('learning_programme_versions').select('manifest').eq('programme_id',enrollment.programme_id).eq('version',enrollment.version).single();
  if (error) throw error;
  const all=sharedAssets??await assets(),p=await applyTeachingCorrections(data.manifest as ProgrammeDefinition,all);
  const approved=all.find(a=>a.kind==='programme'&&currentReview(a)&&'sourceProgrammeId'in a.payload&&a.payload.sourceProgrammeId===p.id&&a.payload.sourceVersion===p.version);
  if(approved){p.publicationStatus='published';p.reviewStatus=`Human review recorded ${approved.reviewed_at}; responsible reviewer ${approved.reviewer_id}. Independent evaluation and learner validation remain separate.`;}
  return p;
}

export async function ownerCompetencies(user: string, now = Date.now()): Promise<LearnerCompetencies> {
  const {data,error}=await supabase.from('learning_enrollments').select('id,user_id,programme_id,version,revision,state,archived_at,updated_at').eq('user_id',user).is('archived_at',null).order('updated_at',{ascending:false});
  if(error)throw error;
  // Share only the current request's asset snapshot and pinned programme definitions.
  // Recompute private evidence from live enrollment state each time; never cache it across requests.
  if(!data?.length)return {items:[],unavailable:0};
  const shared=assets();
  // Attach a rejection handler immediately: all consumers still receive the original rejection.
  void shared.catch(()=>{});
  const definitions=new Map<string,Promise<ProgrammeDefinition>>();
  const compute=async(row:typeof data[number])=>{
    const e={...row,revision:Number(row.revision)} as Enrollment;
    const key=JSON.stringify([e.programme_id,e.version]);
    let definition=definitions.get(key);
    if(!definition){definition=shared.then(all=>enrolledProgrammeDefinition(e,all));definitions.set(key,definition);}
    return competencyEvidence(e,await definition,now).map(item=>({...item,enrollmentId:e.id}));
  };
  const results:PromiseSettledResult<Awaited<ReturnType<typeof compute>>>[]=[];
  for(let offset=0;offset<data.length;offset+=6)results.push(...await Promise.allSettled(data.slice(offset,offset+6).map(compute)));
  return {items:results.flatMap(result=>result.status==='fulfilled'?result.value:[]),unavailable:results.filter(result=>result.status==='rejected').length};
}
