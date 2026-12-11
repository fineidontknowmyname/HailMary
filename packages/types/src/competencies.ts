export interface SkillDefinition {
  id: string;
  title: string;
  aliases: readonly string[];
  parentId?: string;
  prerequisites?: readonly string[];
}

export interface CompetencyEvidence {
  skillId: string;
  skillTitle: string;
  programmeId: string;
  programmeVersion: string;
  objectiveId: string;
  objectiveVersion: string;
  objectiveTitle: string;
  status: 'unknown' | 'review-pending' | 'stale' | 'supported';
  href: string;
}
export interface LearnerCompetencies {
  items: (CompetencyEvidence & { enrollmentId: string })[];
  unavailable: number;
}
