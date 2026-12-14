import type { CompetencyEvidence } from './competencies';

export type ResearchStage = 'validation' | 'pilot';
export type Cohort = 'internship' | 'entry' | 'experienced' | 'unknown';
export type RequirementKind = 'required' | 'preferred' | 'alternative' | 'unspecified';
export type ResearchSkill = { skill_id: string | null; original: string; kind: RequirementKind; alternative_group: string; evidence: string; confidence: 'high' | 'medium' | 'low' };
export interface ResearchPosting {
  id: string; employer_id: string; source_id: string; title: string; role: string; cohort: Cohort;
  region: string; location: string; work_mode: string; experience: string; posted_at: string | null; collected_at: string;
  source_url: string; status_at_collection: 'open' | 'closed' | 'unknown';
  skills: ResearchSkill[];
  requirements: { kind: 'responsibility' | 'qualification' | 'eligibility' | 'other'; text: string; evidence: string }[];
}
export interface ResearchManifest {
  schemaVersion: 'cre-1'; role: string; stage: ResearchStage; validationId: string | null;
  samplingMethod: string; limitations: string;
}
export interface ResearchBundle {
  manifest: ResearchManifest;
  employers: { id: string; name: string }[];
  sources: { id: string; url: string; method: string; permission_evidence: string; verified_at: string }[];
  postings: ResearchPosting[];
  report: string;
}
export interface ResearchPreview {
  fingerprint: string; stage: ResearchStage; role: string; records: number; employers: number; sources: number;
  missingDates: number; unmappedMentions: number; lowConfidenceMentions: number; possibleDuplicates: number;
}
export interface ResearchDataset {
  id: string; role: string; stage: ResearchStage; status: 'imported' | 'accepted' | 'active' | 'retired';
  validation_id: string | null; fingerprint: string; record_count: number; created_at: string; reviewed_at: string | null;
  manifest: ResearchManifest; preview: ResearchPreview;
}
export interface MarketSegment { cohort: 'all' | Cohort; region: string; days: 30 | 90 | 180 | 365; asOf: string }
export interface SkillDemand {
  skillId: string; postings: number; required: number; preferred: number; alternative: number; unspecified: number;
  employerCount: number; demand: number; previousDemand: number | null;
  examples: { url: string; postedAt: string; kind: RequirementKind }[];
}
export interface IndustryTrend {
  skillId: string; currentPostings: number; previousPostings: number;
  currentShare: number; previousShare: number; changePoints: number;
  direction: 'higher' | 'lower' | 'similar';
}
export interface IndustryBreakdown { label: string; postings: number; share: number }
export interface IndustryBrief {
  version: string; current: { from: string; through: string; count: number; mappedShare: number; employerConcentration: number | null };
  previous: { from: string; through: string; count: number; sufficient: boolean };
  trends: IndustryTrend[]; cohortMix: IndustryBreakdown[]; workplaceMix: IndustryBreakdown[];
  withheldCohorts: number; withheldWorkplaces: number; comparable: boolean;
}
export interface MarketInsight {
  datasetId: string; role: string; segment: MarketSegment; version: string;
  count: number; employers: number; sources: number; previousCount: number; missingDates: number;
  unknownSkills: number; lowConfidenceMentions: number; mappedPostings: number; coverage: 'suppressed' | 'limited' | 'pilot';
  skills: SkillDemand[]; cooccurrences: { first: string; second: string; count: number }[];
  regions: string[]; limitations: string; industry?: IndustryBrief;
}
export interface SkillAlignment {
  skillId: string; requirement: string; resumeMention: boolean;
  evidence: CompetencyEvidence['status']; evidenceLinks: { title: string; href: string }[];
}
export interface CareerMatch {
  title: string; company: string; sourceUrl: string; checkedAt: string | null; resumeQuality: number | null;
  skills: SkillAlignment[]; requirementNotes: string[]; eligibilityNotes: string[]; unavailableEvidence: number;
}
export interface LearningAction {
  skillId: string; reason: 'prerequisite' | 'required-demand' | 'observed-demand'; demand: number | null;
  evidence: CompetencyEvidence['status']; action: 'assess' | 'practice' | 'reassess';
  evidenceLinks: { title: string; href: string }[];
  modules: { id: string; title: string; revision: number }[];
  estimatedHours: [number, number] | null; withinBudget: boolean | null; courseHref: string;
}
export interface CreRecommendation {
  market: MarketInsight; resumeQuality: number | null; alignment: SkillAlignment[]; actions: LearningAction[];
  availableHours: number; unavailableEvidence: number; algorithmVersion: string;
}
