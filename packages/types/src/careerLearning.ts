import type { CourseConfig } from './courseBuilder';
import type { CompetencyEvidence } from './competencies';
import type { MarketSegment } from './cre';

export type EvidenceStatus = CompetencyEvidence['status'];
export type CareerLearningSource =
  | { kind:'market'; datasetId:string; datasetFingerprint:string; segment:MarketSegment; count:number; algorithmVersion:string }
  | { kind:'opportunity'; sourceId:string; externalId:string; observedAt:string; sourceFingerprint:string; url:string }
  | { kind:'manual'; sourceFingerprint:string; url:string };
export type CareerLearningTarget = { skillId:string; requirement:string; baseline:EvidenceStatus };
export interface CareerLearningSnapshot {
  title:string;
  source:CareerLearningSource;
  goalType:string;
  targets:CareerLearningTarget[];
  capturedAt:string;
  baselineUnavailable:number;
}
export interface CareerTargetProgress extends CareerLearningTarget {
  current:EvidenceStatus;
  linked:EvidenceStatus;
  links:{title:string;href:string;status:EvidenceStatus}[];
}
export interface CareerLearningRoute {
  id:string; status:'active'|'archived'; created_at:string;
  snapshot:CareerLearningSnapshot;
  progress:CareerTargetProgress[];
  unavailableEvidence:number;
  plan:{id:string;revision:number;enrollment_id:string|null;paused:boolean}|null;
}
export type CareerRouteCoverage = {
  skillId:string; prerequisite:boolean; evidence:EvidenceStatus;
  routeStatus:'supported'|'evidence-capable'|'practice-only'|'missing'|'incompatible';
  modules:{id:string;title:string;revision:number}[];
};
export interface CareerLearningDraft {
  config:CourseConfig;
  recommendedModuleIds:string[];
  coverage:CareerRouteCoverage[];
  sourceState:'captured'|'current'|'changed'|'unavailable'|'historical';
}
export interface CareerLearningDetail extends CareerLearningRoute { draft:CareerLearningDraft }
