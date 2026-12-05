export type StepKind = 'lesson' | 'external-resource' | 'practice' | 'review' | 'project';
export type Requirement = 'required' | 'optional' | 'remedial';
export interface ProgrammeTask {
  id: string; version: string; title: string; problem: string; examples: string; format: 'pseudocode' | 'sql' | 'reasoning' | 'trace' | 'diagram' | 'code' | 'configuration' | 'project';
  attemptRequirements?: { explanation: boolean; verification: boolean; guidance: string };
  transferFor?: string;
  objectiveIds: string[]; rubricId: string; lessonId: string; preparation: string[]; requirement: Requirement;
  policy: 'practice' | 'controlled'; reference?: string; hints?: string[];
}
export interface ProgrammeLesson {
  id: string; version: string; title: string; objectiveIds: string[]; prerequisites: string; minutes: number;
  teach: string[]; example: { problem: string; answer: string; trace: string[]; verify: string; mistakes: string; tradeoff: string };
  guided: { prompt: string; scaffold: string; reference?: string }; taskIds: string[];
}
export interface ProgrammeDefinition {
  id: string; version: string; title: string; summary: string; coverage: string; reviewStatus: string; workload: string; tools: string;
  supersedes?: string; change?: 'minor' | 'substantial';
  publicationStatus?: string;
  teachingCorrections?: {version:string;originalVersion:string;reviewedAt:string;reviewerId:string;moduleAssetId:string;correctionAssetId:string}[];
  courseSources?: { assetId:string; required:boolean; resourceId:string; url:string; title:string; taskIds:string[] }[];
  modules: { id: string; version: string; title: string; objectiveIds: string[] }[];
  objectives: { id: string; version: string; text: string; taskIds: string[]; required: boolean }[];
  lessons: ProgrammeLesson[]; tasks: ProgrammeTask[];
  rubrics: { id: string; version: string; criteria: string[]; levels: string[] }[];
  placements: { id: string; kind: StepKind; targetId: string; requirement: Requirement; why: string; objectiveIds: string[] }[];
  fixtures?: { customers: (string | number)[][]; orders: number[][] }[];
}
export interface ProgrammeState {
  consent: boolean; goal: string; experience: 'beginner' | 'upgrader'; studied: string[];
  drafts: Record<string, { answer: string; reasoning: string; verification?:string; savedAt: string }>;
  exposure: Record<string, { concept?: boolean; hints?: number; reference?: boolean }>;
  resume: { lessonId: string; taskId: string | null; stage: string } | null;
  taskEvidence: Record<string, { attempts: number; evaluated: boolean; passed: boolean; referenceViewed: boolean }>;
  reviews: { id: string; taskId: string; dueAt: string; status: string }[];
  externalStudy?: Record<string,{status:'self-reported';at:string}>;
  reconstruction?: Record<string,{dueAt:string;status:'scheduled'|'active'|'submitted';attemptId?:string}>;
  humanReviews?: Record<string, HumanReview>;
}
export interface HumanReview {
  taskId:string;taskVersion:string;verdict:'supported'|'revise';explanation:boolean;
  independent:boolean;kind:string;transferFor:string|null;submittedAt:string;reviewedAt:string;
  decisionId:string;reviewerId:string;note:string;disputed?:boolean;
}
export interface Enrollment {
  id: string; user_id: string; programme_id: string; version: string; revision: number; state: ProgrammeState;
  archived_at: string | null; updated_at: string;
}
export interface ProgrammeAttempt {
  id: string; taskId: string; taskVersion: string; answer: string; reasoning: string; submittedAt: string;
  result: { ok: boolean; passed?: boolean; error?: string }; evaluator: string; mode: string;
  assistance: Record<string, number | boolean>; explanationStatus: string; requestId: string;
  teachingCorrectionsAvailable?: string[];
  verification?:string;kind?:'practice'|'reconstruction'|'transfer';priorReferenceExposure?:boolean;
}
export interface TimelineItem {
  sequence: number; kind: string; subject: string; occurred_at: string; detail: Record<string, unknown>; enrollment_id: string | null;
}
export interface ProgrammeChecklist {
  id: string; title: string; status: 'not attempted' | 'attempted' | 'passed' | 'unassessed' | 'review pending' | 'reviewed'; href: string; why: string;
}
