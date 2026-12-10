import { useState } from 'react';
import type { ProgrammeState } from '@hailmary/types/src/programmes';

export function ProgrammeNotes({ storageKey, entries, disabled, save }: {
  storageKey: string;
  entries: NonNullable<ProgrammeState['journal']>;
  disabled: boolean;
  save: (text: string) => Promise<unknown>;
}) {
  const [text, setText] = useState(() => {
    try { return sessionStorage.getItem(storageKey) ?? ''; } catch { return ''; }
  });
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  return <details className="learning-panel learning-work-notes">
    <summary>Private notes{entries.length > 0 && ` (${entries.length})`}</summary>
    <form onSubmit={event => {
      event.preventDefault();
      if (disabled || saving || !text.trim()) return;
      setSaving(true);
      setStatus('Saving note…');
      setError('');
      void save(text).then(() => {
        setText('');
        try {
          if (sessionStorage.getItem(storageKey) === text) sessionStorage.removeItem(storageKey);
        } catch { /* Account save succeeded. */ }
        setStatus('Note saved to your account.');
      }).catch(reason => {
        setStatus('');
        setError(reason instanceof Error ? reason.message : 'Could not save your note.');
      }).finally(() => setSaving(false));
    }}>
      <label htmlFor="studio-note">Note for this lesson or task</label>
      <textarea id="studio-note" maxLength={6000} disabled={disabled || saving} value={text} onChange={event => {
        const next = event.target.value;
        setText(next);
        setStatus('');
        setError('');
        try { sessionStorage.setItem(storageKey, next); } catch { setError('Tab recovery is unavailable. Save before leaving this activity.'); }
      }}/>
      <button disabled={disabled || saving || !text.trim()}>Save private note</button>
      {status && <p role="status">{status}</p>}
      {error && <p role="alert">{error}</p>}
    </form>
    {entries.slice().reverse().map(entry => <article key={entry.id}>
      <small>{new Date(entry.createdAt).toLocaleString()}</small>
      <p>{entry.text}</p>
    </article>)}
  </details>;
}
