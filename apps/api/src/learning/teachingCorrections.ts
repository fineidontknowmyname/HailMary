import type { ProgrammeDefinition } from '@hailmary/types/src/programmes';
import type { CourseAsset, ReviewedModule } from '@hailmary/types/src/courseBuilder';
import { supabase } from '../lib/supabase';
import { isDeepStrictEqual } from 'node:util';

// A minor correction may change teaching/example text, never an assessed contract,
// objective, rubric, preparation rule, task identity, fixture or placement.
export function sameAssessment(a:ProgrammeDefinition,b:ProgrammeDefinition){
 const signature=(p:ProgrammeDefinition)=>({modules:p.modules,objectives:p.objectives,tasks:p.tasks,rubrics:p.rubrics,placements:p.placements,fixtures:p.fixtures,
  lessons:p.lessons.map(({teach:_teach,example:_example,...record})=>record)});
 return isDeepStrictEqual(signature(a),signature(b));
}
const reviewed=(a:CourseAsset)=>a.status==='published'&&a.reviewer_id&&a.reviewed_at&&Date.parse(a.reviewed_at)>Date.now()-90*86400000;
export async function applyTeachingCorrections(original:ProgrammeDefinition,all:CourseAsset[]){
 const p=structuredClone(original);p.teachingCorrections=[];
 const candidates=all.filter(a=>a.kind==='module'&&reviewed(a)&&a.parent_id).sort((a,b)=>Date.parse(b.reviewed_at!)-Date.parse(a.reviewed_at!));
 const applied=new Set<string>();
 for(const replacement of candidates){
  const parent=all.find(a=>a.id===replacement.parent_id&&a.kind==='module');if(!parent)continue;
  const custom=p.id.startsWith('custom-');let origin:CourseAsset|undefined=parent,used=false;
  for(let depth=0;origin&&depth<20;depth++){const source=origin.payload as ReviewedModule;if(custom?p.modules.some(m=>m.id===origin!.id):p.id===source.sourceProgrammeId&&p.version===source.sourceVersion){used=true;break;}origin=all.find(a=>a.id===origin!.parent_id&&a.kind==='module');}
  if(!origin||!used||applied.has(origin.id))continue;
  const before=origin.payload as ReviewedModule,after=replacement.payload as ReviewedModule;
  if(!isDeepStrictEqual({...before,sourceVersion:after.sourceVersion},after))continue;
  const {data,error}=await supabase.from('learning_programme_versions').select('manifest').eq('programme_id',after.sourceProgrammeId).eq('version',after.sourceVersion).maybeSingle();if(error)throw error;
  const corrected=data?.manifest as ProgrammeDefinition|undefined;if(!corrected||corrected.change!=='minor'||corrected.supersedes!==(parent.payload as ReviewedModule).sourceVersion)continue;
  const {data:old,error:oldError}=await supabase.from('learning_programme_versions').select('manifest').eq('programme_id',before.sourceProgrammeId).eq('version',before.sourceVersion).single();if(oldError)throw oldError;
  if(!sameAssessment(old.manifest as ProgrammeDefinition,corrected))continue;
  applied.add(origin.id);
  for(const lessonId of before.lessonIds){const id=custom?`${before.sourceProgrammeId}@${before.sourceVersion}::${lessonId}`:lessonId;
   const target=p.lessons.find(l=>l.id===id),update=corrected.lessons.find(l=>l.id===lessonId);if(target&&update){target.teach=update.teach;target.example=update.example;}
  }
  p.teachingCorrections.push({version:corrected.version,originalVersion:before.sourceVersion,reviewedAt:replacement.reviewed_at!,reviewerId:replacement.reviewer_id!,moduleAssetId:origin.id,correctionAssetId:replacement.id});
 }
 return p;
}
