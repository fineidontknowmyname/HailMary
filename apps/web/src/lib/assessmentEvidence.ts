import type { SectionBreakdown } from '../store/useAssessmentStore';

export function weakAssessmentSections(evidenceType: string | undefined, sections: readonly SectionBreakdown[]) {
  if (evidenceType !== 'server_graded') return [];
  return sections.filter(section => section.score < 60).map(section => section.section);
}
