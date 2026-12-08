export interface ProjectBrief {
  title:string; programmeId:string; version:string; lessonId:string; taskId:string;
  taskVersion:string; objectiveIds:string[]; brief:string; prerequisites:string;
  constraints:string[]; deliverables:string[]; rubric:string[]; sourceStatus:string;
}
export interface ProjectEvidence {
  milestones:Record<'scope'|'implementation'|'verification'|'defense',{done:boolean;note:string}>;
  artifacts:{label:string;url:string}[]; decisions:string; testEvidence:string; defense:string;
}
export interface LinkedProject {
  project_id:string; user_id:string; enrollment_id:string; revision:number;
  source:ProjectBrief; state:ProjectEvidence; shared_revision:number|null; created_at:string;
}
export interface ProjectReview {id:string;project_id:string;revision:number;reviewer_id:string;verdict:'revise'|'supported';note:string;created_at:string}
export interface Remediation {
  id:string; assessment_id:string; section:string; programme_id:string; version:string;
  practice_task:string; fresh_task:string; enrollment_id:string|null; created_at:string;
}
