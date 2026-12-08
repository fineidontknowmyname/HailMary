import type { ProgrammeDefinition } from '@hailmary/types/src/programmes';
import type { ProjectBrief, ProjectEvidence } from '@hailmary/types/src/learningConnections';
import { ApiError } from '../middleware/errorHandler';
import { inputText } from './programmes';
export const practiceSource={id:'career-practice',version:'career-practice-1.0.0'};
export const remediationSections=['quant','logic','verbal','data'];
export function projectBrief(p:ProgrammeDefinition,taskId:string):ProjectBrief{
  const t=p.tasks.find(t=>t.id===taskId),l=p.lessons.find(l=>l.id===t?.lessonId);
  if(!t||!l||t.policy==='controlled'||t.transferFor||!(l.unitKind==='case'||p.library?.capstoneLessonIds.includes(l.id)||t.format==='project'))throw new ApiError(400,'PROJECT_SOURCE_REQUIRED','Choose a course case, capstone or practical project task outside a controlled assessment.');
  return {title:l.title,programmeId:p.id,version:p.version,lessonId:l.id,taskId:t.id,taskVersion:t.version,objectiveIds:t.objectiveIds,brief:t.problem,prerequisites:l.prerequisites,
    constraints:['Use your own implementation and synthetic data.','Do not publish private notes, secrets or protected task references.','Finished is a workflow state, not a grading outcome.'],deliverables:['Scoped implementation or design artifact','Reproducible test evidence and edge cases','Technical decisions and a short project defense'],rubric:p.rubrics.find(r=>r.id===t.rubricId)?.criteria??[],sourceStatus:l.authoringStatus==='source-adapted'?'Source adaptation; depth/content review pending.':p.reviewStatus};
}
export const emptyProjectEvidence=():ProjectEvidence=>({milestones:{scope:{done:false,note:''},implementation:{done:false,note:''},verification:{done:false,note:''},defense:{done:false,note:''}},artifacts:[],decisions:'',testEvidence:'',defense:''});
export function projectEvidence(value:unknown):ProjectEvidence{
  if(!value||typeof value!=='object'||Array.isArray(value))throw new ApiError(400,'VALIDATION_ERROR','Send project evidence.');
  const v=value as ProjectEvidence,clean=emptyProjectEvidence();
  for(const key of ['scope','implementation','verification','defense'] as const){const m=v.milestones?.[key];if(!m||typeof m.done!=='boolean')throw new ApiError(400,'VALIDATION_ERROR','Use the four explicit project milestones.');clean.milestones[key]={done:m.done,note:inputText(m.note,4000)};}
  for(const key of ['decisions','testEvidence','defense'] as const)clean[key]=inputText(v[key],12000);
  if(!Array.isArray(v.artifacts)||v.artifacts.length>20)throw new ApiError(400,'VALIDATION_ERROR','Include at most 20 artifact links.');
  clean.artifacts=v.artifacts.map(a=>{const label=inputText(a.label,160,1),url=inputText(a.url,2000,1);let u:URL;try{u=new URL(url);}catch{throw new ApiError(400,'VALIDATION_ERROR','Use a valid HTTPS artifact link.');}if(u.protocol!=='https:'||u.username||u.password)throw new ApiError(400,'VALIDATION_ERROR','Artifact links must use HTTPS without embedded credentials.');return {label,url:u.href};});
  if(Buffer.byteLength(JSON.stringify(clean))>90000)throw new ApiError(400,'CAPACITY_LIMIT','Keep concise evidence notes and link larger artifacts. Your current draft is retained.');
  return clean;
}
