import { ApiErrorMessage } from './ApiErrorMessage';
import { StatusMessage } from './StatusMessage';

export function RequestState({ loading, error, empty, emptyMessage = 'Nothing here yet.', onRetry }: {
  loading?: boolean; error?: unknown; empty?: boolean; emptyMessage?: string; onRetry?: () => void;
}) {
  if (error) return <ApiErrorMessage error={error} onRetry={onRetry} />;
  if (loading) return <div aria-busy="true"><StatusMessage message="Loading..." /></div>;
  if (empty) return <StatusMessage message={emptyMessage} />;
  return null;
}
