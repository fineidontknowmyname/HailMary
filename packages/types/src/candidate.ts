export type ResumeFormat = 'pdf' | 'docx' | 'text';

export interface ResumeInput {
  text: string;
  format: ResumeFormat;
  targetRole: string;
  targetSkills: string[];
}

export interface SkillMention {
  skillId: string;
  excerpt: string;
}

export interface ResumeAnalysis {
  rubricVersion: string;
  sections: { name: string; lines: string[] }[];
  skills: SkillMention[];
  education: string[];
  experience: string[];
  projects: string[];
  dates: string[];
  quality: { name: string; points: number; maximum: number; suggestion: string }[];
  score: number;
  target: { skillId: string; mentioned: boolean }[];
  parseability: string;
}

export interface ResumeVersion {
  id: string;
  created_at: string;
  input: ResumeInput;
  analysis: ResumeAnalysis;
}

export interface OpportunitySource {
  id: string;
  company: string;
  adapter: 'greenhouse' | 'lever';
  board: string;
  official_url: string;
  review_note: string;
  enabled: boolean;
  checked_at: string | null;
  attempted_at: string | null;
  failure: string | null;
}

export interface Opportunity {
  source_id: string;
  external_id: string;
  title: string;
  company: string;
  location: string;
  url: string;
  skill_ids: string[];
  requirements: string[];
  kind: 'internship' | 'job' | 'unknown';
  technical_relevance: 'technical' | 'uncertain';
  posted_at: string | null;
  checked_at: string;
  first_seen_at: string;
  open: boolean;
  vtu_registered: boolean | null;
}

export interface OpportunityReport {
  id: string;
  url: string;
  kind: 'suggestion' | 'scam' | 'closed' | 'incorrect';
  note: string;
  status: 'pending' | 'resolved' | 'dismissed';
  resolution: string | null;
}
