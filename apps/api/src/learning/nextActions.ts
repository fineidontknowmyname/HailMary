import type { Enrollment, ProgrammeDefinition } from '@hailmary/types/src/programmes';
import type { LearningNext, ReviewAction } from '@hailmary/types/src/learningNext';
import { programmeRoute } from './programmes';

export function learningNext(rows:{enrollment:Enrollment;programme:ProgrammeDefinition;paused:boolean}[],warnings:string[]=[],now=Date.now(),globalBudget=30):LearningNext {
  const result:LearningNext={continue:null,next:null,reviews:[],dueCount:0,deferredByBudget:0,studied:0,attempts:0,warnings:[...warnings]};
  const due:ReviewAction[]=[];let spentToday=0;
  for(const {enrollment:e,programme:p,paused} of rows){
    if(e.archived_at)continue;
    result.studied+=e.state.studied.length;result.attempts+=Object.values(e.state.taskEvidence).reduce((n,v)=>n+v.attempts,0);
    const practiced=new Set(e.state.reviews.filter(r=>r.practisedAt&&Date.parse(r.practisedAt)>=now-86400000).map(r=>r.taskId)).size*15;spentToday+=practiced;
    if(paused){result.warnings.push(`${p.title}: paused or required content blocked; resume or replan before scheduling study.`);continue;}
    if(!result.continue){const r=e.state.resume;result.continue={title:p.title,enrollmentId:e.id,href:programmeRoute(e.id,r?.lessonId,r?.taskId??undefined,r?.stage??'learn'),why:'Resume the saved location. Attempts and drafts are preserved.'};const lesson=p.lessons.find(l=>l.id===r?.lessonId)??p.lessons[0],task=p.tasks.find(t=>t.id===r?.taskId)??p.tasks.find(t=>t.lessonId===lesson?.id);if(lesson)result.reentry={recapHref:programmeRoute(e.id,lesson.id,undefined,'example'),practiceHref:programmeRoute(e.id,lesson.id,task?.id,task?'attempt':'guided')};}
    const candidates=e.state.reviews.filter(r=>!['reviewed','practised'].includes(r.status)&&Date.parse(r.dueAt)<=now).sort((a,b)=>Date.parse(a.dueAt)-Date.parse(b.dueAt));
    const seen=new Set<string>();let minutes=practiced;
    for(const r of candidates){
      const t=p.tasks.find(t=>t.id===r.taskId);if(!t){result.warnings.push(`${p.title}: a review target is unavailable in its pinned version.`);continue;}
      if(seen.has(t.id))continue;seen.add(t.id);result.dueCount++;
      const budget=e.state.revisionPreferences?.dailyMinutes??30;
      if(minutes+15>budget){result.deferredByBudget++;continue;}minutes+=15;
      due.push({title:t.title,enrollmentId:e.id,reviewId:r.id,revision:e.revision,href:programmeRoute(e.id,t.lessonId,t.id,'attempt'),why:e.state.taskEvidence[t.id]?.passed?'Retention practice is due. Repeating this task does not establish fresh transfer.':'Practise the taught example and repair an unassessed or unsuccessful attempt; correctness is not presumed.',dueAt:r.dueAt,originalDueAt:r.originalDueAt??null,minutes:15});
    }
    if(!result.next){
      const lesson=p.lessons.find(l=>!e.state.studied.includes(l.id));
      if(lesson)result.next={title:lesson.title,enrollmentId:e.id,href:programmeRoute(e.id,lesson.id),why:'Next unstudied lesson in the pinned programme order. Review its listed prerequisites before attempting tasks.'};
    }
  }
  const prioritized=due.sort((a,b)=>Number(b.why.startsWith('Practise'))-Number(a.why.startsWith('Practise'))||Date.parse(a.dueAt)-Date.parse(b.dueAt));
  const cap=Math.max(0,Math.floor((globalBudget-spentToday)/15));result.reviews=prioritized.slice(0,cap);result.deferredByBudget+=Math.max(0,prioritized.length-cap);
  if(result.reviews[0])result.next=result.reviews[0];
  return result;
}
