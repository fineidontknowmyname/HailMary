import type { Enrollment, ProgrammeDefinition, ProgrammeTask } from '@hailmary/types/src/programmes';

export function isProtectedTask(task?: ProgrammeTask) {
  return task?.policy === 'controlled' || Boolean(task?.transferFor);
}

export function transferUnlocked(enrollment: Enrollment | undefined, programme: ProgrammeDefinition, task: ProgrammeTask, now: number) {
  return task.releasePolicy !== 'reviewed-source' || Boolean(enrollment && (
    enrollment.state.taskEvidence[task.id]?.attempts || (
      !Object.values(enrollment.state.reconstruction ?? {}).some(record => record.status === 'active') && eligibleFreshTransfer(enrollment,programme,task,now)
    )
  ));
}

export function lessonPrerequisites(p:ProgrammeDefinition,lessonId:string):string[]{
  const declared=p.tasks.filter(t=>t.lessonId===lessonId).flatMap(t=>t.preparation).filter(id=>id!==lessonId);
  const position=p.placements.findIndex(s=>s.kind==='lesson'&&s.targetId===lessonId);
  const ordered=position<0?[]:p.placements.slice(0,position).filter(s=>s.kind==='lesson'&&s.requirement==='required').map(s=>s.targetId);
  return [...new Set([...ordered,...declared])];
}
export function taskPrerequisites(e:Enrollment,p:ProgrammeDefinition,t:ProgrammeTask){
  return [...new Set([...t.preparation,...lessonPrerequisites(p,t.lessonId)])].filter(id=>!e.state.studied.includes(id));
}
export function eligibleLesson(e:Enrollment,p:ProgrammeDefinition){
  return p.lessons.find(l=>!e.state.studied.includes(l.id)&&lessonPrerequisites(p,l.id).every(id=>p.lessons.some(l=>l.id===id)&&e.state.studied.includes(id)));
}
export function recentFreshSupport(e:Enrollment,p:ProgrammeDefinition,t:ProgrammeTask,supported:string[],now:number){
  if(!t.objectiveIds.length||!t.objectiveIds.every(id=>supported.includes(id)))return false;
  const reviews=Object.values(e.state.humanReviews??{});
  return t.objectiveIds.every(id=>reviews.some(r=>{
    const fresh=p.tasks.find(task=>task.id===r.taskId&&task.version===r.taskVersion);
    if(r.verdict!=='supported'||r.disputed||!r.explanation||!r.independent||r.kind!=='transfer'||!fresh?.transferFor||fresh.transferFor!==r.transferFor||!fresh.objectiveIds.includes(id))return false;
    const at=Date.parse(r.submittedAt);if(at>now||at<now-30*86400000)return false;
    if(reviews.some(other=>(other.disputed||other.verdict==='revise')&&p.tasks.some(task=>task.id===other.taskId&&task.version===other.taskVersion&&task.objectiveIds.includes(id))&&Date.parse(other.reviewedAt)>=Date.parse(r.reviewedAt)))return false;
    return reviews.some(prior=>prior.taskId===r.transferFor&&prior.verdict==='supported'&&prior.explanation&&!prior.disputed&&p.tasks.some(task=>task.id===prior.taskId&&task.version===prior.taskVersion)&&at-Date.parse(prior.submittedAt)>=86400000);
  }));
}
export function eligibleFreshTransfer(e:Enrollment,p:ProgrammeDefinition,t:ProgrammeTask,now:number){
  if(!t.transferFor||!e.state.taskEvidence[t.transferFor]?.attempts||e.state.taskEvidence[t.id]?.attempts||Object.values(e.state.exposure[t.id]??{}).some(Boolean)||taskPrerequisites(e,p,t).length)return false;
  const reviews=Object.values(e.state.humanReviews??{});
  if(reviews.some(r=>r.taskId===t.id))return false;
  const source=p.tasks.find(task=>task.id===t.transferFor);
  const latest=reviews.filter(r=>r.taskId===source?.id&&r.taskVersion===source.version&&Date.parse(r.submittedAt)<=Date.parse(r.reviewedAt)&&Date.parse(r.reviewedAt)<=now)
    .sort((a,b)=>Date.parse(b.reviewedAt)-Date.parse(a.reviewedAt)||Number(Boolean(b.disputed||b.verdict==='revise'))-Number(Boolean(a.disputed||a.verdict==='revise')))[0];
  return Boolean(latest&&latest.verdict==='supported'&&latest.explanation&&!latest.disputed&&Date.parse(latest.submittedAt)<=now-86400000&&Date.parse(latest.submittedAt)>=now-90*86400000);
}
