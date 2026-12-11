export type StepKind = 'lesson' | 'external-resource' | 'practice' | 'review' | 'project';
export type Requirement = 'required' | 'optional' | 'remedial';
export interface ProgrammeTask {
  id: string; version: string; title: string; problem: string; examples: string; format: 'pseudocode' | 'sql' | 'reasoning' | 'trace' | 'diagram' | 'code' | 'configuration' | 'project';
  attemptRequirements?: { explanation: boolean; verification: boolean; guidance: string };
  transferFor?: string;
  releasePolicy?: 'reviewed-source';
  locked?: boolean;
  difficulty?:string;sourceHash?:string;legacyKey?:string;
  objectiveIds: string[]; rubricId: string; lessonId: string; preparation: string[]; requirement: Requirement;
  policy: 'practice' | 'controlled'; reference?: string; hints?: string[];
}
export interface ProgrammeLesson {
  id: string; version: string; title: string; objectiveIds: string[]; prerequisites: string; minutes: number;
  teach: string[]; example: { problem: string; answer: string; trace: string[]; verify: string; mistakes: string; tradeoff: string };
  guided: { prompt: string; scaffold: string; reference?: string }; taskIds: string[];
  unitKind?:'orientation'|'original'|'arena'|'case';authoringStatus?:'expanded-draft'|'source-adapted';
  sourceDay?:number;sourceHash?:string;referenceIds?:string[];workedAddition?:boolean;
  preservedSource?:{concept:string;example:string;goal:string};
}
export interface ProgrammeDefinition {
  id: string; version: string; title: string; summary: string; coverage: string; reviewStatus: string; workload: string; tools: string;
  supersedes?: string; change?: 'minor' | 'substantial';
  publicationStatus?: string;
  teachingCorrections?: {version:string;originalVersion:string;reviewedAt:string;reviewerId:string;moduleAssetId:string;correctionAssetId:string}[];
  courseSources?: { assetId:string; required:boolean; resourceId:string; url:string; title:string; taskIds:string[] }[];
  modules: { id: string; version: string; title: string; objectiveIds: string[] }[];
  objectives: { id: string; version: string; text: string; taskIds: string[]; required: boolean; skillId?: string;
    composedSource?: { programmeId:string; programmeVersion:string; objectiveId:string } }[];
  lessons: ProgrammeLesson[]; tasks: ProgrammeTask[];
  rubrics: { id: string; version: string; criteria: string[]; levels: string[] }[];
  placements: { id: string; kind: StepKind; targetId: string; requirement: Requirement; why: string; objectiveIds: string[] }[];
  fixtures?: { customers: (string | number)[][]; orders: number[][] }[];
  library?: {
    references:{id:string;url:string;lessonIds:string[]}[];
    glossary:{id:string;term:string;definition:string}[];
    traces:{id:string;title:string;steps:unknown[]}[];
    roles:{id:string;title:string;sourceLessonIds:string[];mappingStatus:string}[];
    legacyPreferences:{startingLevels:string[];careerInterests:string[];dailyHours:number[]};
    externalPractice:{title:string;slug:string;guidance:string;referenceId:string;lessonId:string}[];
    capstoneLessonIds:string[];sourceStatus:string;
    relatedProgrammes:{id:string;version:string;note:string}[];
    importMap?:Record<string,string>;
  };
  coverageAudit?:{originalLessons:number;originalTasks:number;orientationLessons:number;orientationTasks:number;mixedTasks:number;workedAdditions:number;arenas:number;cases:number;expandedDraftOriginalLessons:number;sourceAdaptedOriginalLessons:number;humanApproval:boolean;evaluation:string};
}
export interface ProgrammeState {
  consent: boolean; goal: string; experience: 'beginner' | 'upgrader'; studied: string[];
  drafts: Record<string, { answer: string; reasoning: string; verification?:string; savedAt: string }>;
  exposure: Record<string, { concept?: boolean; hints?: number; reference?: boolean; imported?:boolean }>;
  resume: { lessonId: string; taskId: string | null; stage: string } | null;
  taskEvidence: Record<string, { attempts: number; evaluated: boolean; passed: boolean; referenceViewed: boolean }>;
  reviews: { id: string; taskId: string; dueAt: string; status: string; practisedAt?:string; anchorAt?:string; originalDueAt?:string; scheduleChanges?:{from:string;to:string;at:string}[] }[];
  revisionPreferences?: { intervals:number[]; dailyMinutes:number };
  externalStudy?: Record<string,{status:'self-reported';at:string}>;
  reconstruction?: Record<string,{dueAt:string;status:'scheduled'|'active'|'submitted';attemptId?:string;originalDueAt?:string;scheduleChanges?:{from:string;to:string;at:string}[]}>;
  humanReviews?: Record<string, HumanReview>;
  journal?:{id:string;text:string;createdAt:string;provenance?:string;lessonId?:string;taskId?:string}[];
  bookmarks?:string[];
  preferences?:{startingLevel:string;interest:string;dailyHours:number};
  importRecoveries?:{id:string;fingerprint:string;importedAt:string;summary:string}[];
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
export interface ProgrammeFocus {
  skillId?: string;
  objectiveId: string;
  objectiveTitle: string;
  skillTitle: string;
  evidence: 'supported' | 'stale' | 'review-pending' | 'unknown';
  reason: string;
  next?: { title: string; href: string };
}
