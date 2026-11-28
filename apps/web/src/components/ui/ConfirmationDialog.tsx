import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ApiError } from '../../lib/api';
import { ApiErrorMessage } from './ApiErrorMessage';
import { useModalFocusTrap } from '../../hooks/useModalFocusTrap';

export function ConfirmationDialog({ title, description, busy, error, onCheck, onConfirm, onCancel }: {
  title: string; description: string; busy?: boolean; error?: unknown; onCheck?: () => void; onConfirm: () => void; onCancel: () => void;
}) {
  const ref = useModalFocusTrap<HTMLDivElement>();
  useEffect(() => {
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape' && !busy) onCancel(); };
    window.addEventListener('keydown', escape); return () => window.removeEventListener('keydown', escape);
  }, [busy, onCancel]);
  return createPortal(<div className="reference-modal-backdrop">
    <div ref={ref} role="alertdialog" aria-modal="true" aria-labelledby="confirmation-title" aria-describedby="confirmation-description" tabIndex={-1} className="reference-modal-drawer p-6">
      <h2 id="confirmation-title" className="text-xl font-bold mb-3">{title}</h2>
      <p id="confirmation-description" className="text-sm mb-5">{description}</p>
      {error != null && <ApiErrorMessage error={error} onCheck={onCheck} />}
      <div className="flex flex-wrap gap-3">
        <button type="button" className="reference-outline p-3" disabled={busy} onClick={onCancel}>Cancel</button>
        <button type="button" className="reference-primary p-3" disabled={busy || (error instanceof ApiError && error.outcomeUnknown)} onClick={onConfirm}>{busy ? 'Working...' : 'Confirm'}</button>
      </div>
    </div>
  </div>, document.body);
}
