import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { LearningSnapshot } from '@hailmary/types/src/learning';
import { api } from '../lib/api';
import { NextAction } from './NextAction';
import type { Intel } from '@hailmary/types';

export function LearningReturnPanel({ onStartResource }: { onStartResource: (resource: Intel) => void }) {
  const [snapshot, setSnapshot] = useState<LearningSnapshot | null>(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [checkedAt, setCheckedAt] = useState(0);
  useEffect(() => {
    let alive = true;
    setError('');
    setSnapshot(null);
    api.get<LearningSnapshot>('/api/learning/state').then(data => { if (alive) { setSnapshot(data); setCheckedAt(Date.now()); } })
      .catch(e => { if (alive) setError(e instanceof Error ? e.message : 'Saved learning could not be loaded.'); });
    return () => { alive = false; };
  }, [retry]);
  const state = snapshot?.state;
  const due = state?.revision.filter(r => r.status === 'scheduled' && new Date(r.dueAt).getTime() <= checkedAt).length;
  return <section id="my-learning" className="reference-panel p-5 mb-8" aria-labelledby="my-learning-title">
    <h2 id="my-learning-title" className="text-xl mb-2">Your learning</h2>
    <p className="text-sm mb-4">Saved activity, attempts and advisory feedback are different kinds of evidence. Completion alone does not demonstrate competency.</p>
    <nav aria-label="Personal learning" className="flex flex-wrap gap-4 mb-4">
      <Link className="reference-outline p-3" to="/learn">Learning Studio</Link>
      <Link className="reference-outline p-3" to="/path">Learning Path</Link>
      <Link className="reference-outline p-3" to="/missions">Mission Log</Link>
    </nav>
    {error && <p role="alert">{error} <button className="reference-outline p-2" onClick={() => setRetry(v => v + 1)}>Retry saved learning</button></p>}
    <div className="grid gap-4 sm:grid-cols-2">
      <article><h3>Continue</h3><p>{error ? 'Saved work unavailable.' : !state ? 'Loading saved work…' : state.active ? `Saved task: ${state.active.taskId}` : Object.keys(state.drafts).length ? `${Object.keys(state.drafts).length} saved task drafts. Open Studio to resume.` : 'No saved Studio task yet. Start with orientation.'}</p><Link to="/learn">Open Studio</Link><p className="text-sm">Active library sessions appear in the saved-session panel above.</p></article>
      <article><h3>Next</h3><p className="text-sm">Library suggestions use saved weak topics and resource history. Choose your route in Learning Path.</p><NextAction onStartResource={onStartResource} /><Link to="/path">Choose a path step</Link></article>
      <article><h3>Review</h3><p>{error ? 'Review schedule unavailable.' : !state ? 'Loading review schedule…' : due ? `${due} Studio reviews are due.` : 'No Studio reviews currently due.'}</p><Link to="/learn?view=revision">Open Studio revision</Link></article>
      <article><h3>Progress</h3><p>{error ? 'Studio evidence unavailable.' : !state ? 'Loading Studio evidence…' : `${state.studied.length} lessons marked studied; ${state.attempts.length} submitted attempts. Independent competency is not inferred.`}</p><Link to="/learn?view=evidence">Studio evidence</Link> · <Link to="/missions">Resource history</Link><p className="text-sm">These are saved totals. Changes since your last visit are not yet tracked.</p></article>
    </div>
  </section>;
}
