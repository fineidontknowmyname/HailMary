import { requestAuth } from '../../auth/authFlow';
import { useEffect, useState } from 'react';
import { ApiError } from '../../lib/api';
import { StatusMessage } from './StatusMessage';

export function ApiErrorMessage({ error, onRetry, onCheck }: { error: unknown; onRetry?: () => void; onCheck?: () => void }) {
  const failure = error instanceof ApiError ? error : null;
  const [retryAt, setRetryAt] = useState(() => Date.now() + (failure?.retryAfterMs ?? 0));
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setRetryAt(Date.now() + (failure?.retryAfterMs ?? 0));
    setNow(Date.now());
    if (!failure?.retryAfterMs) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [failure]);
  if (failure?.code === 'CANCELLED' && !failure.outcomeUnknown) return null;
  const auth = failure?.status === 401;
  const titles: Record<string, string> = { TIMEOUT: 'Request timed out', OFFLINE: 'Connection unavailable', NETWORK_ERROR: 'Service unreachable', VALIDATION_ERROR: 'Check your input', RATE_LIMITED: 'Please wait', INVALID_RESPONSE: 'Unexpected response', EMPTY_RESPONSE: 'Empty response' };
  const waitSeconds = Math.max(0, Math.ceil((retryAt - now) / 1000));
  const canRetry = onRetry && !failure?.outcomeUnknown && (!failure || failure.retryable || ['INVALID_RESPONSE', 'EMPTY_RESPONSE'].includes(failure.code ?? ''));
  return <StatusMessage tone={failure?.outcomeUnknown ? 'warning' : 'error'}
    title={auth ? 'Sign in to continue' : failure?.outcomeUnknown ? 'Saved state needs checking' : titles[failure?.code ?? ''] || 'Request could not be completed'}
    message={(error instanceof Error ? error.message : typeof error === 'string' ? error : 'Please try again.') + (waitSeconds ? ` Retry in ${waitSeconds}s.` : '')}
    action={auth ? <button type="button" className="reference-outline p-2" onClick={() => requestAuth()}>Sign in</button>
      : failure?.outcomeUnknown && onCheck ? <button type="button" className="reference-outline p-2" onClick={onCheck}>Check saved state</button>
      : canRetry ? <button type="button" className="reference-outline p-2" disabled={waitSeconds > 0} onClick={onRetry}>Retry</button> : undefined} />;
}
