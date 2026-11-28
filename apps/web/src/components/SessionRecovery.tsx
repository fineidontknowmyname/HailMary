import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { sessionChanged, type StudySession } from '../lib/studySessions';
import SessionManager from './SessionManager';
import { StatusMessage } from './ui/StatusMessage';

export function SessionRecovery({ user }: { user: { id: string } }) {
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [selected, setSelected] = useState<StudySession | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let cancelled = false;
    let inFlight = false;
    const refresh = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const data = await api.get<StudySession[]>('/api/sessions/active');
        if (!cancelled) { setSessions(data); setError(null); }
      } catch (failure) { if (!cancelled) setError(failure instanceof Error ? failure.message : 'Could not check saved study sessions.'); }
      finally { inFlight = false; }
    };
    void refresh();
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener('focus', refresh);
    window.addEventListener('online', refresh);
    window.addEventListener('hailmary-session-changed', refresh);
    return () => {
      cancelled = true; window.clearInterval(timer);
      window.removeEventListener('focus', refresh); window.removeEventListener('online', refresh);
      window.removeEventListener('hailmary-session-changed', refresh);
    };
  }, [user.id, version]);
  return (
    <section aria-label="Saved study sessions" className="reference-shell px-4 py-3">
      {error && <StatusMessage tone="error" message={error} action={<button type="button" onClick={() => setVersion(value => value + 1)}>Retry</button>} />}
      {sessions.map(session => (
        <div key={session.id} className="reference-panel p-3 mb-2 flex flex-wrap items-center gap-3">
          <p className="text-sm flex-1">Saved session: {session.resources?.title || 'Resource unavailable'}. Resume, end, or discard it before starting another.</p>
          {session.resources && <button type="button" className="reference-outline p-2" onClick={() => setSelected(session)}>Review saved session</button>}
          <button type="button" className="reference-outline p-2" disabled={busy} onClick={async () => {
            setBusy(true);
            try { await api.post('/api/sessions/abandon', { session_id: session.id }); sessionChanged(); }
            catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not discard the session.'); }
            finally { setBusy(false); }
          }}>Discard without credit</button>
        </div>
      ))}
      {selected?.resources && <SessionManager resource={selected.resources} user={user} onClose={() => { setSelected(null); setVersion(value => value + 1); }} />}
    </section>
  );
}
