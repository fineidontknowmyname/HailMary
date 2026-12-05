export type DepthLevel = 'surface' | 'guided' | 'deep' | 'foundational';

export interface Intel {
  id: string;
  title: string;
  description: string;
  type: 'course' | 'doc' | 'video' | 'practice' | 'project' | 'roadmap' | 'interview' | 'opensource' | (string & {});
  source: string;
  link: string;
  depth: DepthLevel | (string & {});
  understanding: string | null;
  tags: string[];
  domains: string[];
  curation?: {
    languages?: string[]; prerequisites?: string[]; estimated_minutes?: number; access_model?: 'free' | 'freemium' | 'paid' | 'unknown';
    pricing_source_url?: string; certificate?: 'included' | 'paid' | 'none' | 'unknown'; certificate_source_url?: string;
    reviewed_at?: string; review_source_url?: string; featured_rank?: number;
  } | null;
  legacy_type?: string | null;
  legacy_depth?: string | null;
  difficulty?: string | null;
  video_id?: string;
  playlist_id?: string;
}

export interface UserProgress {
  userId: string;
  intelId: string;
  completedAt: string;
  challengeCompleted: boolean;
  feynmanResponse?: string;
  verifiedBy?: 'ai' | 'fallback' | null;
  evidenceType?: string;
  evidenceId?: string | null;
}

export interface AssessmentSectionBreakdown {
  section: string;
  total: number;
  correct: number;
  score: number;
}

export interface AssessmentAttempt {
  id: string;
  variant: string | null;
  score: number;
  totalQuestions: number;
  timeTakenSeconds: number;
  sectionBreakdown: AssessmentSectionBreakdown[] | null;
  createdAt: string;
  evidenceType: string;
  attemptId: string | null;
}

export interface KnowledgeStateEntry {
  topic: string;
  status: 'practiced' | 'ai_reviewed' | 'legacy_unverified' | 'weak' | 'decaying' | 'untested' | null;
  evidenceType: string;
  evidenceId: string | null;
  source: 'feynman' | 'assessment' | 'struggle' | null;
  confidence: number | null;
  lastVerifiedAt: string | null;
  lastTestedAt: string | null;
  lastStruggledAt: string | null;
  struggleCount: number;
  lastMisconception: string | null;
  difficulty: string | null;
  solvedStreak: number;
  hardSkips: number;
  updatedAt: string | null;
}

export interface SectionRecommendation {
  section: string;
  resources: Intel[];
}

export interface LearningPath {
  revision: number;
  id: string;
  user_id: string;
  domain: string;
  language: string | null;
  level: string | null;
  goal: string | null;
  path_order: string[];
  created_at: string;
}

export type NextAction =
  | { kind: 'weak-section'; topic: string; message: string; resourceId: string; resourceTitle: string; resourceLink: string | null }
  | { kind: 'revisit'; message: string; resourceId: string; resourceTitle: string; resourceLink: string | null }
  | { kind: 'none'; message: null };
