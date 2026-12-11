import { Link } from 'react-router-dom';
import { programmeHref, type ProgrammeWorkspace } from '../lib/programmes';

const evidenceLabel = {
  supported: 'Supported by reviewed evidence',
  stale: 'Older reviewed evidence',
  'review-pending': 'Attempt saved · review or transfer needed',
  unknown: 'Evidence needed',
};

export function ProgrammeFocusPanel({ data }: { data: ProgrammeWorkspace }) {
  const { programme, enrollment, focus = [], courseStatus } = data;
  const { state, id } = enrollment;
  const orientation = programme.lessons.find(lesson => lesson.id === 'ie.orientation.day0');
  const diagnostic = programme.lessons.find(lesson => lesson.id === 'ie.lesson.001');
  const diagnosticTask = diagnostic?.taskIds[0];
  const active = !enrollment.archived_at && !courseStatus?.paused && !courseStatus?.checks.some(check => check.required)
    && !Object.values(state.reconstruction ?? {}).some(record => record.status === 'active');
  return <section className="learning-panel">
    <h2>Skill focus</h2>
    {active && orientation && !state.studied.includes(orientation.id) && <article>
      <h3>Day 0 orientation</h3>
      <p>{state.experience === 'upgrader' ? 'Review the attempt format, then use the optional diagnostic to decide where to practise.' : 'Start with the problem, trace an example, then explain your own approach in pseudocode.'}</p>
      <Link to={programmeHref(id, orientation.id)}>Open Day 0</Link>
    </article>}
    {active && orientation && state.studied.includes(orientation.id) && diagnostic
      && !diagnostic.taskIds.some(taskId => state.taskEvidence[taskId]?.attempts) && <article>
      <h3>Optional starting diagnostic</h3>
      <p>Try Day 1 to identify what to practise. You can also choose a skill objective below.</p>
      <Link to={programmeHref(id, diagnostic.id, diagnosticTask, diagnosticTask ? 'attempt' : 'learn')}>Open Day 1 diagnostic</Link>
    </article>}
    {focus.length ? <ul className="learning-focus-list">{focus.map(row => <li key={row.objectiveId}>
      <h3>{row.skillTitle}</h3>
      <p>{row.objectiveTitle}</p>
      <small>{evidenceLabel[row.evidence]}</small>
      <p>{row.reason}</p>
      {row.next && <Link to={row.next.href}>{row.next.title}</Link>}
    </li>)}</ul> : <p>No version-mapped skill recommendations are available for this enrollment.</p>}
    {programme.id === 'independent-engineer' && <Link to="/learn/career">Explore engineering career practice</Link>}
  </section>;
}
