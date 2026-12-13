export type AssetStatus = 'draft' | 'in_review' | 'changes_requested' | 'approved' | 'published' | 'outdated';
export type Cost = { status: 'free' | 'paid' | 'unknown' | 'not-applicable'; detail: string };
export interface ProviderSection {
  provider: string; title: string; url: string; resourceId: string; section: string;
  sourceProgrammeId: string; sourceVersion: string; objectiveIds: string[]; taskIds: string[]; prerequisites: string[];
  coverage: string; gaps: string; provenance: string; access: string; restrictions: string;
  costs: { learning: Cost; credential: Cost; exam: Cost; lab: Cost }; license: 'link-only';
  researchedAt: string; evidenceUrls: string[];
  studyHours: [number,number] | null;
}
export interface ReviewedModule {
  title: string; sourceProgrammeId: string; sourceVersion: string; lessonIds: string[]; taskIds: string[];
  objectiveIds: string[]; prerequisiteModules: string[]; requiredSections: string[]; tools: string[];
  goals: string[]; bridge: boolean; deliverable: string;
  effort: Record<'setup'|'instruction'|'practice'|'retries'|'assessment'|'project'|'revision',[number,number]>;
}
export interface CourseAsset {
  id: string; kind: 'module' | 'section' | 'programme'; status: AssetStatus; revision: number;
  payload: ReviewedModule | ProviderSection | { title: string; sourceProgrammeId: string; sourceVersion: string };
  created_by: string | null; reviewer_id: string | null; reviewed_at: string | null; review_note: string;
  parent_id: string | null; health?: { status: string; checked_at: string; detail: string } | null;
  resourceAvailable?: boolean;
  skillIds?: string[];
  readyForPlanning?: boolean;
  evidenceObjectives?: {
    key: string; skillId: string; requiredTaskIds: string[]; includedTaskIds: string[];
    transfers: { taskId: string; practiceId: string }[];
  }[];
}
export interface SkillCourseCatalogue {
  modules: CourseAsset[];
  providers: CourseAsset[];
}
export interface CourseConfig {
  goal: string; goalType: string; experience: 'beginner'|'upgrader'|'unsure'; hoursPerWeek: number; targetWeeks: number;
  familiarity: string[]; tools: string[]; moduleIds: string[]; sectionIds: string[]; diagnostic: boolean; paused: boolean;
}
export interface CoursePreview {
  ready: boolean; blockers: string[]; warnings: string[]; outcomes: string[]; sampleTasks: {title:string;problem:string;format:string}[];
  deliverables: string[]; tools: string[]; prerequisites: string[]; totalHours: [number,number]; weeks: [number,number];
  effort: ReviewedModule['effort']; guidance: string; sources: CourseAsset[]; assetVersions: {id:string;revision:number;required:boolean}[];
  retainedEvidence: string; changes: string[]; relatedEnrollmentId: string|null; limits: string;
}
export interface CoursePlan { id:string; user_id:string; revision:number; config:CourseConfig; preview:CoursePreview; enrollment_id:string|null; updated_at:string }
export interface CourseProposal { id:string; plan_id:string; base_revision:number; config:CourseConfig; preview:CoursePreview; applied:boolean }
