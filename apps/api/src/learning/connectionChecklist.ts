import type { Enrollment, ProgrammeChecklist } from '@hailmary/types/src/programmes';
import type { LinkedProject, ProjectReview, Remediation } from '@hailmary/types/src/learningConnections';
import { supabase } from '../lib/supabase';
import { programmeRoute } from './programmes';

export async function connectionChecklist(e:Enrollment,base:ProgrammeChecklist[]):Promise<ProgrammeChecklist[]>{
  const results=await Promise.all([
    supabase.from('learning_project_links').select('*').eq('user_id',e.user_id).eq('enrollment_id',e.id),
    supabase.from('learning_project_reviews').select('*').eq('user_id',e.user_id).order('created_at',{ascending:false}),
    supabase.from('learning_remediations').select('*').eq('user_id',e.user_id).eq('enrollment_id',e.id),
  ]);
  if(results.some(r=>r.error))return [...base,{id:'course-project-storage',title:'Course project and remediation records unavailable',status:'unassessed',href:'/learn/connections',why:'Linked work could not be read. Check the deployment/schema or retry. Existing lesson evidence remains accessible; no project pass is presumed.'}];
  const projects=(results[0].data??[]) as LinkedProject[],reviews=(results[1].data??[]) as ProjectReview[],remedies=(results[2].data??[]) as Remediation[];
  const projectRows=projects.map(p=>{const review=reviews.find(r=>r.project_id===p.project_id&&Number(r.revision)===Number(p.revision));return {id:'project:'+p.project_id,title:p.source.title,status:review?.verdict==='supported'?'reviewed' as const:review?'attempted' as const:'review pending' as const,href:'/learn/connections?project='+p.project_id,why:review?`Human artifact review for evidence revision ${p.revision}: ${review.verdict}. This is project evidence, not a whole-course competency or employment claim.`:'Submit implementation, tests and defense, then explicitly share this version with a course reviewer. Workflow Finished alone awards no grading result.'};});
  const rows=base.map(row=>{const p=projects.find(p=>p.source.taskId===row.id&&p.source.version===e.version),review=p?reviews.find(r=>r.project_id===p.project_id&&Number(r.revision)===Number(p.revision)):null;return review?.verdict==='supported'?{...row,status:'reviewed' as const,href:'/learn/connections?project='+p!.project_id,why:'Pinned project task supported by human artifact review. Objective-level independent transfer and other course requirements remain separate.'}:row;});
  for(const r of remedies)for(const [kind,task] of [['Practice',r.practice_task],['Fresh check',r.fresh_task]]){
    const evidence=e.state.taskEvidence[task],human=Object.values(e.state.humanReviews??{}).filter(v=>v.taskId===task&&!v.disputed).sort((a,b)=>Date.parse(b.reviewedAt)-Date.parse(a.reviewedAt))[0];
    rows.push({id:r.id+':'+task,title:`${kind}: ${r.section}`,status:human?.verdict==='supported'?'reviewed':evidence?'review pending':'not attempted',href:programmeRoute(e.id,'career.'+r.section,task,'attempt'),why:`Learner-confirmed follow-up to assessment ${r.assessment_id}. Original results are retained; ${kind==='Fresh check'?'use a first-seen aligned task after source practice; repeating it is ordinary practice.':'this lesson teaches one bounded pattern, not the whole section.'}`});
  }
  return [...rows,...projectRows];
}
