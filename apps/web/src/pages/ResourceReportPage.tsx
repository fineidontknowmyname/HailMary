import { useState, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { api } from '../lib/api';
import { AuthGate } from '../components/ui/AuthGate';
import { ApiErrorMessage } from '../components/ui/ApiErrorMessage';
import { StatusMessage } from '../components/ui/StatusMessage';
export default function ResourceReportPage() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const id = params.get('resource') || '';
  if (!user) return <AuthGate title="Report a resource link" description="Sign in to report a broken or outdated resource. Your selected resource will be kept through sign-in." />;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return <StatusMessage tone="error" message="Choose a resource from the catalog before reporting a link." />;
  return <ReportForm key={`${user.id}:${id}`} resourceId={id} />;
}
function ReportForm({ resourceId: id }: { resourceId: string }) {
  const [reason,setReason] = useState('unavailable');
  const [details,setDetails] = useState('');
  const [locked,setLocked] = useState(false);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState<unknown>(null);
  const [sent,setSent] = useState(false);
  const frozen = useRef<{ resource_id: string; request_id: string; reason: string; details: string } | null>(null);
  async function submit(event: React.FormEvent) {
    event.preventDefault(); if (busy || sent) return;
    setBusy(true); setError(null); setLocked(true);
    frozen.current ??= { resource_id: id, request_id: crypto.randomUUID(), reason, details: details.trim() };
    try { await api.post('/api/resources/report',frozen.current); setSent(true); }
    catch (failure) { setError(failure); }
    finally { setBusy(false); }
  }
  return <section className="reference-panel max-w-xl mx-auto p-6 my-8"><h1 className="text-2xl font-bold mb-4">Report a resource link</h1>
    <p className="text-sm mb-4">Reports are saved for curator review. This does not immediately remove a resource or change learning credit. Do not include personal information.</p>
    {sent ? <StatusMessage tone="success" message="Report received for review. Thank you." /> : <form onSubmit={submit} className="space-y-4" aria-busy={busy}>
      {error != null && <ApiErrorMessage error={error} />}
      <label className="block">Problem<select className="reference-input" value={reason} disabled={busy || locked} onChange={event => setReason(event.target.value)}><option value="unavailable">Page unavailable or broken</option><option value="wrong_destination">Wrong destination</option><option value="outdated">Outdated information or access terms</option><option value="other">Other</option></select></label>
      <label className="block">Details (optional)<textarea className="reference-input" value={details} maxLength={1000} disabled={busy || locked} onChange={event => setDetails(event.target.value)} /></label>
      {error != null && <p className="text-sm">Retry sends the same saved request ID and details to avoid duplicates. Reload this page to begin a different report.</p>}
      <button type="submit" className="reference-primary p-3" disabled={busy}>{busy ? 'Submitting...' : error ? 'Retry report' : 'Submit report'}</button>
    </form>}
    <Link className="underline inline-block mt-5" to="/">Return to catalog</Link>
  </section>;
}
