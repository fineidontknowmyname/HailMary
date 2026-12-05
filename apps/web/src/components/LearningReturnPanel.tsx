import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { ProgrammeSummary } from '../lib/programmes';
import { api } from '../lib/api';
import { NextAction } from './NextAction';
import type { Intel } from '@hailmary/types';

export function LearningReturnPanel({ onStartResource }: { onStartResource: (resource: Intel) => void }) {
  const [snapshot, setSnapshot] = useState<ProgrammeSummary[] | null>(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let alive = true;
    setError('');
    setSnapshot(null);
    api.get<ProgrammeSummary[]>('/api/programmes/overview').then(data => { if (alive) setSnapshot(data); })
      .catch(e => { if (alive) setError(e instanceof Error ? e.message : 'Saved learning could not be loaded.'); });
    return () => { alive = false; };
  }, [retry]);
  const active = snapshot?.filter(p => !p.archived), latest = active?.[0];
  const due = active?.reduce((n,p) => n+p.due,0) ?? 0;
  const studied = active?.reduce((n,p) => n+p.studied,0) ?? 0, attempts = active?.reduce((n,p) => n+p.attempts,0) ?? 0;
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
      <article><h3>Continue</h3><p>{error ? 'Saved work unavailable.' : !snapshot ? 'Loading saved work…' : latest ? latest.title : 'No active programme yet. Preview a learning route.'}</p><Link to={latest?.resumeHref ?? '/learn'}>{latest ? 'Resume exact saved activity' : 'Open Studio'}</Link><p className="text-sm">Active library sessions appear in the saved-session panel above.</p></article>
      <article><h3>Next</h3><p className="text-sm">Library suggestions use saved weak topics and resource history. Choose your route in Learning Path.</p><NextAction onStartResource={onStartResource} /><Link to="/path">Choose a path step</Link></article>
      <article><h3>Review</h3><p>{error ? 'Review schedule unavailable.' : !snapshot ? 'Loading review schedule…' : due ? `${due} programme reviews are due.` : 'No active programme reviews currently due.'}</p><Link to="/missions">Review programme summaries</Link></article>
      <article><h3>Progress</h3><p>{error ? 'Programme evidence unavailable.' : !snapshot ? 'Loading programme evidence…' : `${studied} lessons marked studied; ${attempts} submitted attempts across active programmes. Independent competency is not inferred.`}</p><Link to="/missions">Evidence and activity history</Link><p className="text-sm">Totals use the same records as Mission Log. Changes since your last visit are not yet tracked.</p></article>
    </div>
  </section>;
}
