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
      <details className="learning-disclosure"><summary>What counts as competency evidence?</summary><p>Each entry covers one course objective and version. Recent support requires human review and delayed independent transfer within the evidence window.</p></details>
      <RequestState empty={!evidence.length} emptyMessage="Your active enrollments have no mapped objectives yet." />
      {[...bySkill].map(([skillId, rows]) => (
        <details key={skillId}>
          <summary><span>{rows[0].skillTitle}</span> <span className="learning-chip">{rows.filter(r=>r.status==='supported').length}/{rows.length} supported</span></summary>
          <ul>
            {rows.map(row => (
              <li key={`${row.href}:${row.objectiveId}:${row.objectiveVersion}`}>
                <Link to={row.href}>{row.objectiveTitle}</Link><p className="learning-meta">{row.programmeVersion}</p><span className="learning-chip">{labels[row.status]}</span>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </section>
  );
}
