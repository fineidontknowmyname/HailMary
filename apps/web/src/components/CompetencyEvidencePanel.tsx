import { Link } from 'react-router-dom';
import type { CompetencyEvidence } from '@hailmary/types/src/competencies';
import { RequestState } from './ui/RequestState';

const labels: Record<CompetencyEvidence['status'], string> = {
  unknown: 'No recorded attempt',
  'review-pending': 'Review or independent transfer needed',
  stale: 'Fresh evidence needed',
  supported: 'Recent reviewed evidence',
};

export function CompetencyEvidencePanel({ evidence }: { evidence: CompetencyEvidence[] }) {
  const bySkill = new Map<string, CompetencyEvidence[]>();
  for (const row of evidence) {
    const group = bySkill.get(row.skillId) ?? [];
    group.push(row);
    bySkill.set(row.skillId, group);
  }
  return (
    <section className="learning-panel">
      <h2>Competency evidence</h2>
      <p>Each entry covers one course objective and version. Recent support requires human review and delayed independent transfer within the evidence window.</p>
      <RequestState empty={!evidence.length} emptyMessage="Your active enrollments have no mapped objectives yet." />
      {[...bySkill].map(([skillId, rows]) => (
        <details key={skillId}>
          <summary>{rows[0].skillTitle} ({rows.length})</summary>
          <ul>
            {rows.map(row => (
              <li key={`${row.href}:${row.objectiveId}:${row.objectiveVersion}`}>
                <Link to={row.href}>{row.objectiveTitle}</Link> · {row.programmeVersion} · {labels[row.status]}
              </li>
            ))}
          </ul>
        </details>
      ))}
    </section>
  );
}
