import { randomUUID } from 'node:crypto';
import type { Enrollment, ProgrammeAttempt, ProgrammeChecklist, ProgrammeDefinition, ProgrammeState } from '@hailmary/types/src/programmes';
import { ApiError } from '../middleware/errorHandler';
import { evaluate } from './evaluate';
import { applyRecordImport, publicLibrary } from './programmeRecords';
import { isProtectedTask, recentFreshSupport, transferUnlocked } from './reviewPolicy';

const invalid = (message: string, status = 400): never => { throw new ApiError(status, 'PROGRAMME_REQUEST', message); };
export function inputText(value: unknown, max: number, min = 0): string {
  if (typeof value !== 'string' || value.length > max || value.trim().length < min) return invalid(`Enter ${min}–${max} characters.`);
  return value;
}
export function initialProgrammeState(goal: string, experience: 'beginner' | 'upgrader'): ProgrammeState {
  return { consent: true, goal, experience, studied: [], drafts: {}, exposure: {}, resume: null, taskEvidence: {}, reviews: [] };
}
export function programmeRoute(enrollment: string, lesson?: string, task?: string, stage = 'learn') {
  return `/learn/enrollments/${enrollment}${lesson ? `/lessons/${encodeURIComponent(lesson)}` : ''}${task ? `/tasks/${encodeURIComponent(task)}` : ''}?stage=${stage}`;
}
export function publicProgramme(p: ProgrammeDefinition, enrollment?: Enrollment, now = Date.now()) {
  const locked = new Set(p.tasks.filter(task => !transferUnlocked(enrollment,p,task,now)).map(task => task.id));
  const lockedRubrics = new Set(p.tasks.filter(task => locked.has(task.id)).map(task => task.rubricId));
  return { id:p.id,version:p.version,title:p.title,summary:p.summary,coverage:p.coverage,reviewStatus:p.reviewStatus,workload:p.workload,tools:p.tools,
    library:publicLibrary(p),coverageAudit:p.coverageAudit?{originalLessons:p.coverageAudit.originalLessons,originalTasks:p.coverageAudit.originalTasks,orientationLessons:p.coverageAudit.orientationLessons,orientationTasks:p.coverageAudit.orientationTasks,mixedTasks:p.coverageAudit.mixedTasks,workedAdditions:p.coverageAudit.workedAdditions,arenas:p.coverageAudit.arenas,cases:p.coverageAudit.cases,expandedDraftOriginalLessons:p.coverageAudit.expandedDraftOriginalLessons,sourceAdaptedOriginalLessons:p.coverageAudit.sourceAdaptedOriginalLessons,humanApproval:false,evaluation:p.coverageAudit.evaluation}:undefined,
    supersedes:p.supersedes,change:p.change,publicationStatus:p.publicationStatus,teachingCorrections:p.teachingCorrections,courseSources:p.courseSources?.map(s=>({assetId:s.assetId,required:s.required,resourceId:s.resourceId,url:s.url,title:s.title,taskIds:s.taskIds})),
    modules:p.modules.map(m=>({id:m.id,version:m.version,title:m.title,objectiveIds:m.objectiveIds})),
    objectives:p.objectives.map(o=>({id:o.id,version:o.version,text:o.text,taskIds:o.taskIds,required:o.required})),
    rubrics:p.rubrics.filter(r=>!lockedRubrics.has(r.id)).map(r=>({id:r.id,version:r.version,criteria:r.criteria,levels:r.levels})),
    placements:p.placements.map(s=>({id:s.id,kind:s.kind,targetId:s.targetId,requirement:s.requirement,why:s.why,objectiveIds:s.objectiveIds})),
    fixtures:p.fixtures?.length?[{customers:p.fixtures[0].customers,orders:p.fixtures[0].orders}]:undefined,
    lessons:p.lessons.map(l=>({id:l.id,version:l.version,title:l.title,objectiveIds:l.objectiveIds,prerequisites:l.prerequisites,minutes:l.minutes,teach:l.teach,unitKind:l.unitKind,authoringStatus:l.authoringStatus,sourceDay:l.sourceDay,referenceIds:l.referenceIds,workedAddition:l.workedAddition,preservedSource:l.preservedSource?{concept:l.preservedSource.concept,example:l.preservedSource.example,goal:l.preservedSource.goal}:undefined,
      example:{problem:l.example.problem,answer:l.example.answer,trace:l.example.trace,verify:l.example.verify,mistakes:l.example.mistakes,tradeoff:l.example.tradeoff},guided:{prompt:l.guided.prompt,scaffold:l.guided.scaffold},taskIds:l.taskIds})),
    tasks:p.tasks.map(t=>({id:t.id,version:t.version,title:t.title,problem:locked.has(t.id)?'':t.problem,examples:locked.has(t.id)?'':t.examples,format:t.format,difficulty:typeof t.difficulty==='string'?t.difficulty:undefined,objectiveIds:t.objectiveIds,rubricId:t.rubricId,lessonId:t.lessonId,preparation:t.preparation,requirement:t.requirement,policy:t.policy,attemptRequirements:t.attemptRequirements&&!locked.has(t.id)?{explanation:t.attemptRequirements.explanation,verification:t.attemptRequirements.verification,guidance:t.attemptRequirements.guidance}:undefined,transferFor:t.transferFor,releasePolicy:t.releasePolicy,locked:locked.has(t.id)||undefined})) };
}
export const objectiveEvidenceMaxAge = 90 * 86400000;
export function supportedObjectives(e:Enrollment,p:ProgrammeDefinition,now=Date.now(),submittedAfter=-Infinity){
  const taskVersions = new Map(p.tasks.map(task=>[task.id,task.version]));
  const usable=Object.values(e.state.humanReviews??{}).filter(review=>{
    const submitted=Date.parse(review.submittedAt),reviewed=Date.parse(review.reviewedAt);
    return taskVersions.get(review.taskId)===review.taskVersion&&Number.isFinite(submitted)&&Number.isFinite(reviewed)&&submitted<=reviewed&&reviewed<=now;
  });
  const adverse=new Map<string,number>();
  for(const review of usable){
    if(review.disputed||review.verdict==='revise')adverse.set(review.taskId,Math.max(adverse.get(review.taskId)??-Infinity,Date.parse(review.reviewedAt)));
  }
  const reviews=usable.filter(review=>review.verdict==='supported'&&review.explanation&&Date.parse(review.submittedAt)>=submittedAfter&&Date.parse(review.reviewedAt)>(adverse.get(review.taskId)??-Infinity));
  return p.objectives.filter(o=>o.required&&o.taskIds.length>0&&o.taskIds.filter(id=>!p.tasks.find(t=>t.id===id)?.transferFor).every(id=>reviews.some(r=>r.taskId===id))&&reviews.some(r=>{
    const transfer=p.tasks.find(t=>t.id===r.taskId);
    return r.kind==='transfer'&&r.independent&&transfer?.objectiveIds.includes(o.id)&&transfer.transferFor===r.transferFor&&reviews.some(prior=>prior.taskId===r.transferFor&&Date.parse(r.submittedAt)-Date.parse(prior.submittedAt)>=86400000);
  })).map(o=>o.id);
}
export function checklist(e: Enrollment, p: ProgrammeDefinition): ProgrammeChecklist[] {
  const now=Date.now(),supported=supportedObjectives(e,p,now,now-objectiveEvidenceMaxAge);
  const rows: ProgrammeChecklist[] = p.tasks.filter(t => t.requirement === 'required').map(t => {
    const evidence = e.state.taskEvidence[t.id];
    const reviewed=Object.values(e.state.humanReviews??{}).some(r=>r.taskId===t.id&&r.taskVersion===t.version&&r.verdict==='supported'&&!r.disputed);
    const status = reviewed ? 'reviewed' : !evidence ? 'not attempted' : evidence.passed ? 'passed' : evidence.evaluated ? 'attempted' : 'unassessed';
    return { id: t.id, title: t.title, status, href: programmeRoute(e.id, t.lessonId, t.id, 'attempt'), why: p.objectives.filter(o => t.objectiveIds.includes(o.id)).map(o => o.text).join(' ') };
  });
  for (const o of p.objectives.filter(o => o.required)) rows.push({ id: o.id, title: o.text, status: supported.includes(o.id)?'reviewed':o.taskIds.some(id => e.state.taskEvidence[id]) ? 'review pending' : 'not attempted', href: programmeRoute(e.id, p.tasks.find(t => o.taskIds.includes(t.id))?.lessonId), why: supported.includes(o.id)?'Human rubric/explanation review and an unaided aligned transfer submitted at least one day after reviewed source work support this objective in this version.':'Human rubric/explanation review and fresh aligned transfer at least one day later are required. Fixture passes alone do not demonstrate this objective.' });
  for (const r of e.state.reviews.filter(r => !['reviewed','practised'].includes(r.status)&&!p.tasks.some(t=>t.id===r.taskId&&recentFreshSupport(e,p,t,supported,Date.now())))) {
    const task = p.tasks.find(t => t.id === r.taskId);
    rows.push({ id: r.id, title: `Follow-up: ${task?.title ?? r.taskId}`, status: 'review pending', href: programmeRoute(e.id, task?.lessonId, task?.id, 'attempt'), why: `Scheduled ${r.dueAt}. A fresh aligned problem and review are needed; repeating the original task is practice.` });
  }
  return rows;
}
export function evidenceSummary(e: Enrollment, p: ProgrammeDefinition) {
  const now=Date.now(),values=Object.values(e.state.taskEvidence),supported=supportedObjectives(e,p,now,now-objectiveEvidenceMaxAge);
  return { enrollmentId: e.id, programmeId: e.programme_id, title: p.title, version: e.version, archived: Boolean(e.archived_at), studied: e.state.studied.length,
    attempted: values.filter(v => v.attempts > 0).length, attempts: values.reduce((n,v) => n + v.attempts, 0),
    evaluated: values.filter(v => v.evaluated).length, passed: values.filter(v => v.passed).length,
    demonstrated: supported.length, reviewPending: supported.length<p.objectives.filter(o=>o.required).length, due: new Set(e.state.reviews.filter(r => !['reviewed','practised'].includes(r.status) && Date.parse(r.dueAt) <= Date.now()&&!p.tasks.some(t=>t.id===r.taskId&&recentFreshSupport(e,p,t,supported,Date.now()))).map(r=>r.taskId)).size,
    resumeHref: e.state.resume ? programmeRoute(e.id, e.state.resume.lessonId, e.state.resume.taskId ?? undefined, e.state.resume.stage) : programmeRoute(e.id),
    note: 'Task-specific evidence. Demonstration requires recorded human rubric/explanation review and unaided aligned transfer at least one day later; no whole-course credential or mastery is awarded.' };
}
export async function programmeTransition(enrollment: Enrollment, p: ProgrammeDefinition, action: string, b: Record<string, unknown>, requestId: string, local: boolean) {
  const s: ProgrammeState = structuredClone(enrollment.state);
  const task = p.tasks.find(t => t.id === b.taskId), lesson = p.lessons.find(l => l.id === b.lessonId);
  const now = new Date().toISOString();
  let result: unknown = { saved: true }, attempt: ProgrammeAttempt | null = null;
  let report: Record<string, unknown> | null = null, archive: boolean | null = null;
  const currentTask = p.tasks.find(t => t.id === s.resume?.taskId);
  const protectedAttempt = s.resume?.stage === 'attempt' && isProtectedTask(currentTask);
  const reconstructing = Object.values(s.reconstruction ?? {}).some(record => record.status === 'active');
  if (task && ['position','draft','submit'].includes(action) && !transferUnlocked(enrollment,p,task,Date.parse(now))) {
    invalid('Fresh transfer unlocks after prerequisite study, a supported source review, and at least 24 hours since the source submission.', 403);
  }
  switch (action) {
    case 'position': {
      if (!lesson || !['learn','example','guided','attempt'].includes(String(b.stage))) invalid('Unknown lesson or stage.');
      if (b.taskId && (!task || task.lessonId !== lesson!.id)) invalid('The task does not belong to this lesson.');
      s.resume = { lessonId: lesson!.id, taskId: task?.id ?? null, stage: String(b.stage) }; break;
    }
    case 'studied': if (!lesson) invalid('Unknown lesson.'); else if (!s.studied.includes(lesson.id)) s.studied.push(lesson.id); break;
    case 'draft':
      if (!task) invalid('Unknown task.');
      s.drafts[task!.id] = { answer: inputText(b.answer, 12000), reasoning: inputText(b.reasoning, 6000), verification:inputText(b.verification??'',6000), savedAt: now };
      s.resume = { lessonId: task!.lessonId, taskId: task!.id, stage: 'attempt' }; break;
    case 'submit': {
      if (!task) invalid('Unknown task.');
      if (task!.preparation.some(id => !s.studied.includes(id))) invalid('Read the mapped prerequisite lesson and mark it studied before submitting this task. Familiarity alone is not competency evidence.', 403);
      const answer = inputText(b.answer, 12000, 1), reasoning = inputText(b.reasoning??'', 6000, task!.attemptRequirements?.explanation===false?0:1), verification=inputText(b.verification??'',6000);
      if(task!.attemptRequirements?.verification&&!verification.trim())invalid('Describe a normal or boundary check required by this task. Your draft is retained.');
      if(task!.transferFor&&!s.taskEvidence[task!.transferFor]?.attempts)invalid('Submit the mapped practice task before this fresh transfer.',403);
      const reconstruct=s.reconstruction?.[task!.id]?.status==='active';
      if(Object.entries(s.reconstruction??{}).some(([id,r])=>r.status==='active'&&id!==task!.id))invalid('End the active reconstruction before submitting another task.',409);
      const checked = task!.format === 'sql' && p.fixtures
        ? await evaluate(answer, task!.reference!, p.fixtures, local,{ownerId:enrollment.user_id,enrollmentId:enrollment.id,taskId:task!.id,taskVersion:task!.version,requestId})
        : { ok: false, error: 'Saved for rubric self-review. No authoritative evaluator is available for this answer format; no correctness awarded.' };
      attempt = { id: randomUUID(), requestId, taskId: task!.id, taskVersion: task!.version, answer, reasoning, submittedAt: now,
        mode: reconstruct?'unaided reconstruction; not proctored':isProtectedTask(task) ? 'platform-help-disabled; not proctored' : 'practice', assistance: reconstruct?{}:{ ...s.exposure[task!.id] },
        verification,kind:task!.transferFor&&!s.taskEvidence[task!.id]?.attempts?'transfer':reconstruct?'reconstruction':'practice',priorReferenceExposure:Boolean(s.exposure[task!.id]?.reference),
        result: checked, evaluator: checked.ok ? checked.evaluator??'Restricted SQLite fixture checks' : 'Not evaluated', explanationStatus: 'Human review pending' };
      if(reconstruct)s.reconstruction![task!.id]={...s.reconstruction![task!.id],status:'submitted',attemptId:attempt.id};
      attempt.teachingCorrectionsAvailable=p.teachingCorrections?.map(c=>c.version)??[];
      const prior = s.taskEvidence[task!.id];
      s.taskEvidence[task!.id] = { attempts: (prior?.attempts ?? 0) + 1, evaluated: Boolean(prior?.evaluated || checked.ok), passed: Boolean(prior?.passed || checked.passed), referenceViewed: Boolean(s.exposure[task!.id]?.reference || prior?.referenceViewed) };
      s.drafts[task!.id] = { answer, reasoning, verification, savedAt: now };
      s.resume = { lessonId: task!.lessonId, taskId: task!.id, stage: 'attempt' };
      if (!s.reviews.some(r => r.taskId === task!.id)) for (const days of s.revisionPreferences?.intervals??[1,3,7,14,30]) {const dueAt=new Date(Date.now()+days*86400000).toISOString();s.reviews.push({ id: randomUUID(), taskId: task!.id, anchorAt:now,originalDueAt:dueAt,dueAt, status: 'scheduled' });}
      result = attempt; break;
    }
    case 'assist': {
      if (reconstructing) invalid('End unaided reconstruction before requesting assistance.',403);
      if (protectedAttempt || isProtectedTask(task)) invalid('Platform assistance is disabled for checkpoints and fresh transfer tasks. Open the lesson for prerequisite teaching.', 403);
      if (!task) invalid('Unknown task.');
      const exposure = s.exposure[task!.id] ||= {};
      const teaching = p.lessons.find(l => l.id === task!.lessonId)!;
      if (b.mode === 'concept') { exposure.concept = true; result = { source: 'HailMary teaching; see programme review status', text: teaching.teach.join('\n\n') }; }
      else if (b.mode === 'review') result = { source: 'Rubric self-review; not a grade', text: p.rubrics.find(r => r.id === task!.rubricId)!.criteria.join('\n') };
      else if (b.mode === 'hint' || b.mode === 'reference') {
        if (!s.taskEvidence[task!.id]?.attempts) invalid('Submit an attempt before opening task hints or a reference. Concept help is available in practice.', 403);
        if (b.mode === 'hint') { result = { source: 'HailMary task hint', text: task!.hints?.[Math.min(exposure.hints??0,Math.max(0,(task!.hints?.length??1)-1))] ?? 'Trace a normal and boundary input against the contract.' }; exposure.hints = (exposure.hints ?? 0)+1; }
        else { exposure.reference = true; result = { source: 'Reference; reconstruct afterward', text: task!.reference + '\n\nClose the reference, reconstruct unaided, then solve a changed aligned problem. You may return later.' }; }
      } else invalid('Unknown assistance mode.');
      break;
    }
    case 'guided':
      if (reconstructing || protectedAttempt) invalid('End unaided work before requesting guided help.',403);
      if (!lesson || inputText(b.answer, 12000, 1).length === 0) invalid('Try the guided exercise first.');
      result = { source: 'Guided comparison, not a correctness award', text: lesson!.guided.reference }; break;
    case 'reconstruction-plan': {
      if(!task||!s.exposure[task.id]?.reference||task.transferFor)invalid('Reconstruction follows reference exposure on a practice task.');
      const dueAt=inputText(b.dueAt,40,1),due=Date.parse(dueAt);
      if(!Number.isFinite(due)||due<Date.now()-1000||due>Date.now()+180*86400000)invalid('Choose a reconstruction date within the next 180 days.');
      if(Object.values(s.reconstruction??{}).some(r=>r.status==='active'))invalid('End the active reconstruction first.',409);
      s.reconstruction??={};const prior=s.reconstruction[task!.id],to=new Date(due).toISOString();
      if(prior?.status==='submitted')invalid('Keep submitted reconstruction history; subsequent repetition is ordinary practice.',409);
      const changes=prior?.scheduleChanges??[];if(changes.length>=100)invalid('Reconstruction schedule history is full.',409);
      s.reconstruction[task!.id]={dueAt:to,status:'scheduled',originalDueAt:prior?.originalDueAt??(prior?undefined:to),scheduleChanges:prior?[...changes,{from:prior.dueAt,to,at:now}]:[]};break;
    }
    case 'reconstruction-defer': {
      const r=task?s.reconstruction?.[task.id]:null;if(!r||r.status!=='scheduled')invalid('Choose a scheduled reconstruction.');
      const from=r!.dueAt,to=new Date(Math.max(Date.now(),Date.parse(from))+86400000).toISOString();r!.scheduleChanges??=[];
      if(r!.scheduleChanges.length>=100)invalid('Reconstruction schedule history is full.',409);
      r!.scheduleChanges.push({from,to,at:now});r!.dueAt=to;break;
    }
    case 'reconstruction-start': {
      if(!task||s.reconstruction?.[task.id]?.status!=='scheduled')invalid('Schedule reconstruction after closing a viewed reference first.');
      if(Date.parse(s.reconstruction![task!.id].dueAt)>Date.now())invalid('This reconstruction is scheduled for later. Earlier repetition remains practice.',409);
      if(Object.values(s.reconstruction??{}).some(r=>r.status==='active'))invalid('End the active reconstruction first.',409);
      s.reconstruction![task!.id].status='active';break;
    }
    case 'reconstruction-end': {
      if(!task||s.reconstruction?.[task.id]?.status!=='active')invalid('No active reconstruction for this task.');
      s.reconstruction![task!.id].status='scheduled';break;
    }
    case 'report': {
      if (!task) invalid('Unknown task.');
      if (!['unclear instructions','missing prerequisite','suspected incorrect answer'].includes(String(b.reason))) invalid('Choose a report reason.');
      report = { id: randomUUID(), taskId: task!.id, reason: b.reason, notes: inputText(b.notes, 3000, 1), sharedAttemptId: typeof b.sharedAttemptId === 'string' ? b.sharedAttemptId : null };
      result = { reportId: report.id, message: 'Report saved. Your draft is unchanged. No competency penalty was applied; human review is pending.' }; break;
    }
    case 'archive': archive = true; break;
    case 'restore': archive = false; break;
    case 'defer': {
      const review = s.reviews.find(r => r.id === b.reviewId); if (!review) invalid('Unknown review.');
        if(['reviewed','practised'].includes(review!.status))invalid('This follow-up is already recorded. Keep its history.',409);
        const from=review!.dueAt,to=new Date(Math.max(Date.now(),Date.parse(from))+86400000).toISOString();
        if(!review!.originalDueAt&&review!.status==='scheduled')review!.originalDueAt=from;review!.scheduleChanges??=[];
        if(review!.scheduleChanges.length>=100)invalid('Schedule history is full. Keep the current review and choose another next action.',409);
        review!.scheduleChanges.push({from,to,at:now});review!.dueAt=to;review!.status='deferred';break;
    }
    case 'revision-preferences': {
      const intervals=b.intervals;
      if(!Array.isArray(intervals)||intervals.length<1||intervals.length>10||intervals.some((n,i)=>!Number.isInteger(n)||n<1||n>365||(i>0&&n<=intervals[i-1]))||!Number.isInteger(b.dailyMinutes)||Number(b.dailyMinutes)<15||Number(b.dailyMinutes)>120)invalid('Choose 1–10 increasing day intervals and a 15–120 minute daily review budget.');
      s.revisionPreferences={intervals:intervals as number[],dailyMinutes:Number(b.dailyMinutes)};
      result={saved:true,message:'Settings apply to future reviews. Existing dates, attempts and deferrals are retained.'};break;
    }
    case 'review-practised': {
      const review=s.reviews.find(r=>r.id===b.reviewId);
      if(!review||Date.parse(review.dueAt)>Date.now()||['reviewed','practised'].includes(review.status))invalid('Choose an outstanding due review. Early repetition remains ordinary practice.');
      for(const r of s.reviews)if(r.taskId===review!.taskId&&Date.parse(r.dueAt)<=Date.now()&&!['reviewed','practised'].includes(r.status)){r.status='practised';r.practisedAt=now;}
      result={saved:true,message:'Voluntary practice recorded as self-report. No correctness, retention or competency credit awarded.'};break;
    }
    case 'provider-study': {
      const source=p.courseSources?.find(source=>source.assetId===b.assetId);if(!source)invalid('Unknown mapped provider section.');
      s.externalStudy??={};s.externalStudy[source!.assetId]={status:'self-reported',at:now};
      result={saved:true,message:'Provider study is self-reported. No verified provider completion, credential or HailMary competency was awarded.'};break;
    }
    case 'journal-add': {
      if (reconstructing || protectedAttempt || isProtectedTask(task)) invalid('Finish or leave unaided work before saving a note.', 403);
      if ((b.lessonId !== undefined && !lesson) || (b.taskId !== undefined && (!task || task.lessonId !== lesson?.id))) invalid('Choose a lesson and task from this programme version.');
      s.journal??=[];if(s.journal.length>=1000)invalid('The 1,000-entry journal capacity is reached. Keep your current draft and export saved records; additional storage is needed.',409);
      const entry={id:randomUUID(),text:inputText(b.text,6000,1),createdAt:now,provenance:'Account-owned reflection; not a grade',...(lesson && {lessonId:lesson.id}),...(task && {taskId:task.id})};
      s.journal.push(entry);result=entry;break;
    }
    case 'bookmark': {
      if(!lesson||typeof b.enabled!=='boolean')invalid('Choose a known lesson and explicit bookmark state.');
      s.bookmarks=(s.bookmarks??[]).filter(id=>id!==lesson!.id);if(b.enabled)s.bookmarks.push(lesson!.id);break;
    }
    case 'preferences': {
      const options=p.library?.legacyPreferences??{startingLevels:['Beginner','Know basics','Build with assistance','Independent programmer'],careerInterests:['Exploring'],dailyHours:[1,2,4,6]};
      if(!options.startingLevels.includes(String(b.startingLevel))||!options.careerInterests.includes(String(b.interest))||!options.dailyHours.includes(Number(b.dailyHours)))invalid('Choose listed programme preferences.');
      s.preferences={startingLevel:String(b.startingLevel),interest:String(b.interest),dailyHours:Number(b.dailyHours)};break;
    }
    case 'import-records': result=applyRecordImport(p,s,b);break;
    default: invalid('Unknown programme action.', 404);
  }
  if(Buffer.byteLength(JSON.stringify(s,null,1))>1900000)invalid('This enrollment is near its bounded record capacity. Export saved records and keep your current input; additional storage is needed before more records can be saved. Nothing was discarded.',409);
  return { state: s, result, attempt, report, archive };
}
