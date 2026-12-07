import type { Enrollment, ProgrammeDefinition } from '@hailmary/types/src/programmes';
import type { LearningAction, LearningNext, ReviewAction } from '@hailmary/types/src/learningNext';
import { programmeRoute, supportedObjectives } from './programmes';
import { eligibleFreshTransfer, eligibleLesson, recentFreshSupport, taskPrerequisites } from './reviewPolicy';

export function learningNext(rows:{enrollment:Enrollment;programme:ProgrammeDefinition;paused:boolean}[],warnings:string[]=[],now=Date.now(),globalBudget=30):LearningNext {
  const result:LearningNext={continue:null,next:null,reviews:[],dueCount:0,deferredByBudget:0,studied:0,attempts:0,warnings:[...warnings],reducedCount:0,blockedCount:0,mixed:false};
  const due:(ReviewAction&{priority:number;topic:string;budget:number})[]=[];
  let spentToday=0,freshAction:LearningAction|null=null,repair:LearningAction|null=null;
  const courseSpent=new Map<string,number>();
  for(const {enrollment:e,programme:p,paused} of rows){
    if(e.archived_at)continue;
    result.studied+=e.state.studied.length;result.attempts+=Object.values(e.state.taskEvidence).reduce((n,v)=>n+v.attempts,0);
    const practiced=new Set(e.state.reviews.filter(r=>r.practisedAt&&Date.parse(r.practisedAt)>=now-86400000&&Date.parse(r.practisedAt)<=now).map(r=>r.taskId)).size*15;
    courseSpent.set(e.id,practiced);spentToday+=practiced;
    if(paused){result.warnings.push(`${p.title}: paused or required content blocked; resume or replan before scheduling study.`);continue;}
    if(!result.continue){const r=e.state.resume;result.continue={title:p.title,enrollmentId:e.id,href:programmeRoute(e.id,r?.lessonId,r?.taskId??undefined,r?.stage??'learn'),why:'Resume the saved location. Attempts and drafts are preserved.'};const lesson=p.lessons.find(l=>l.id===r?.lessonId)??p.lessons[0],task=p.tasks.find(t=>t.id===r?.taskId)??p.tasks.find(t=>t.lessonId===lesson?.id);if(lesson)result.reentry={recapHref:programmeRoute(e.id,lesson.id,undefined,'example'),practiceHref:programmeRoute(e.id,lesson.id,task?.id,task?'attempt':'guided')};}
    const supported=supportedObjectives(e,p),seen=new Set<string>();
    const candidates=e.state.reviews.filter(r=>!['reviewed','practised'].includes(r.status)&&Date.parse(r.dueAt)<=now).sort((a,b)=>Date.parse(a.dueAt)-Date.parse(b.dueAt));
    for(const r of candidates){
      const t=p.tasks.find(t=>t.id===r.taskId);if(!t){result.warnings.push(`${p.title}: a review target is unavailable in its pinned version.`);continue;}
      if(seen.has(t.id))continue;seen.add(t.id);
      if(recentFreshSupport(e,p,t,supported,now)){result.reducedCount!++;continue;}
      result.dueCount++;
      const missing=taskPrerequisites(e,p,t);
      if(missing.length){result.blockedCount!++;const l=eligibleLesson(e,p);if(l&&!repair)repair={title:l.title,enrollmentId:e.id,href:programmeRoute(e.id,l.id),why:'Prerequisite repair: study the next eligible teaching step before this due task. Study marks describe preparation, not demonstrated competency.'};if(missing.some(id=>!p.lessons.some(l=>l.id===id)))result.warnings.push(`${t.title}: required teaching is missing; no eligible task recommendation is made.`);continue;}
      const weak=!e.state.taskEvidence[t.id]?.passed;
      due.push({title:t.title,enrollmentId:e.id,reviewId:r.id,revision:e.revision,href:programmeRoute(e.id,t.lessonId,t.id,'attempt'),why:weak?'Repair an unsuccessful or unassessed attempt using its taught example and rubric; correctness is not presumed.':'Retention practice is due. Repetition is practice, not fresh transfer evidence.',dueAt:r.dueAt,originalDueAt:r.originalDueAt??null,minutes:15,source:'review',taskId:t.id,priority:weak?1:2,topic:t.objectiveIds.slice().sort().join('|')||t.lessonId,budget:e.state.revisionPreferences?.dailyMinutes??30});
    }
    for(const [id,r] of Object.entries(e.state.reconstruction??{})){
      if(r.status!=='scheduled'||Date.parse(r.dueAt)>now)continue;
      const t=p.tasks.find(t=>t.id===id);if(!t||taskPrerequisites(e,p,t).length)continue;
      // One task appears once even when a routine review and reconstruction coincide.
      const existing=due.findIndex(d=>d.enrollmentId===e.id&&d.taskId===id);if(existing>=0)due.splice(existing,1);else result.dueCount++;
      due.push({title:`Unaided reconstruction: ${t.title}`,enrollmentId:e.id,reviewId:id,taskId:id,source:'reconstruction',revision:e.revision,href:programmeRoute(e.id,t.lessonId,t.id,'attempt'),why:'A reconstruction planned after reference exposure is due. Start unaided mode in Studio; no automatic correctness or retention credit.',dueAt:r.dueAt,originalDueAt:r.originalDueAt??null,minutes:15,priority:0,topic:t.objectiveIds.slice().sort().join('|')||t.lessonId,budget:e.state.revisionPreferences?.dailyMinutes??30});
    }
    if(!freshAction){const t=p.tasks.find(t=>eligibleFreshTransfer(e,p,t,now));if(t)freshAction={title:t.title,enrollmentId:e.id,href:programmeRoute(e.id,t.lessonId,t.id,'attempt'),why:'First-seen aligned transfer is available after reviewed source work and a delay of at least one day. Attempt without platform assistance; only subsequent review can support an objective.'};}
    if(!result.next){const l=eligibleLesson(e,p);if(l)result.next={title:l.title,enrollmentId:e.id,href:programmeRoute(e.id,l.id),why:'Eligible teaching step: declared lesson dependencies and earlier required teaching are marked studied. This permits study, not a competency award.'};else if(p.lessons.some(l=>!e.state.studied.includes(l.id)))result.warnings.push(`${p.title}: no teaching step is eligible. Check missing or cyclic prerequisite mappings; your work is retained.`);}
  }
  const pool=due.sort((a,b)=>a.priority-b.priority||Date.parse(a.dueAt)-Date.parse(b.dueAt));
  const cap=Math.max(0,Math.floor((globalBudget-spentToday)/15));let previousTopic='';
  while(pool.length&&result.reviews.length<cap){
    const eligible=pool.filter(r=>(courseSpent.get(r.enrollmentId)??0)+r.minutes<=r.budget);if(!eligible.length)break;
    const urgent=eligible[0],different=eligible.find(r=>r.topic!==previousTopic&&r.priority===urgent.priority),item=different??urgent;
    if(previousTopic&&previousTopic!==item.topic)result.mixed=true;
    previousTopic=item.topic;pool.splice(pool.indexOf(item),1);courseSpent.set(item.enrollmentId,(courseSpent.get(item.enrollmentId)??0)+item.minutes);
    const {priority:_priority,topic:_topic,budget:_budget,...publicItem}=item;result.reviews.push(publicItem);
  }
  result.deferredByBudget=pool.length;
  result.next=repair??(cap>0?freshAction:null)??result.reviews[0]??result.next;
  return result;
}