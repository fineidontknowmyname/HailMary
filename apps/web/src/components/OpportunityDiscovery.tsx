import { useEffect, useRef, useState } from 'react';
import type { Opportunity, OpportunityReport, OpportunitySource } from '@hailmary/types/src/candidate';
import { findSkill } from '@hailmary/types/competencies.cjs';
import { api } from '../lib/api';

const base = '/api/career-intelligence';
type Page = { items: Opportunity[]; next: number | null; enabledSources: number };
type ReviewQueue = { sources: OpportunitySource[]; reports: OpportunityReport[]; history: {source_id:string;attempted_at:string;status:string;listing_count:number}[] };
const emptySource = { company: '', adapter: 'greenhouse', board: '', officialUrl: '', note: '', attested: false };

export function OpportunityDiscovery({ signedIn, onSave, onCompare }: { signedIn: boolean; onSave?: (item: Opportunity) => boolean; onCompare?: (item: Opportunity) => void }) {
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('all');
  const [technical, setTechnical] = useState('all');
  const [url, setUrl] = useState('');
  const [page, setPage] = useState<Page | null>(null);
  const [filter, setFilter] = useState({ q: '', kind: 'all', url: '', technical: 'all' });
  const [queue, setQueue] = useState<ReviewQueue | null>(null);
  const [reviewer, setReviewer] = useState(false);
  const [source, setSource] = useState(emptySource);
  const [reportKind, setReportKind] = useState('suggestion');
  const [reportNote, setReportNote] = useState('');
  const [reportUrl, setReportUrl] = useState('');
  const [resolution, setResolution] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const reportRequest = useRef<{ id: string; payload: string } | null>(null);
  const loadPage = (params: { q: string; kind: string; url: string; technical: string }, offset = 0, signal?: AbortSignal) =>
    api.get<Page>(base + '/opportunities?' + new URLSearchParams({ ...params, offset: String(offset) }), { signal });
  useEffect(() => {
    const controller = new AbortController();
    void loadPage({ q: '', kind: 'all', url: '', technical: 'all' }, 0, controller.signal).then(setPage).catch(e => {
      if (!controller.signal.aborted) setError(e.message);
    });
    if (signedIn) void api.get<{ allowed: boolean }>(base + '/review-access', { signal: controller.signal }).then(v => setReviewer(v.allowed)).catch(e => {
      if (!controller.signal.aborted) setError(e.message);
    });
    return () => controller.abort();
  }, [signedIn]);
  async function perform(fn: () => Promise<void>) {
    setBusy(true); setError(''); setMessage('');
    try { await fn(); } catch (e) { setError(e instanceof Error ? e.message : 'Request failed.'); } finally { setBusy(false); }
  }
  async function refreshQueue() { setQueue(await api.get<ReviewQueue>(base + '/review')); }
  async function search() {
    const next = { q: query, kind, url, technical };
    setPage(await loadPage(next)); setFilter(next);
  }
  async function sendReport() {
    const body = { kind: reportKind, note: reportNote, url: reportUrl }, payload = JSON.stringify(body);
    if (reportRequest.current?.payload !== payload) reportRequest.current = {id:crypto.randomUUID(),payload};
    await api.post(base + '/reports', { id: reportRequest.current.id, ...body });
    reportRequest.current = null;
    setReportNote(''); setMessage('Submitted for human moderation.');
    if (queue) await refreshQueue();
  }
  return <section className="learning-panel" aria-label="Opportunity discovery">
    <h2>Opportunity discovery</h2>
    <p>Browse listings from reviewed employer feeds. Requirements are extracted from source text; skill mentions are informational. Recheck the official job page before applying.</p>
    {error && <p role="alert">{error}</p>}{message && <p role="status">{message}</p>}
    <fieldset disabled={busy}>
      <label>Search job titles<input value={query} maxLength={100} onChange={event => setQuery(event.target.value)}/></label>
      <label>Opportunity type<select value={kind} onChange={event => setKind(event.target.value)}><option value="all">All opportunities</option><option value="internship">Internships</option><option value="job">Jobs</option></select></label>
      <label>Technical relevance<select value={technical} onChange={event => setTechnical(event.target.value)}><option value="all">All fields</option><option value="technical">Technical signals present</option><option value="uncertain">Uncertain relevance</option></select></label>
      <label>Find a known application URL (optional)<input type="url" maxLength={2048} value={url} onChange={event => setUrl(event.target.value)}/></label>
      <button onClick={() => void perform(search)}>Search reviewed feeds</button>
      {page && <p>{page.enabledSources} approved feed(s) enabled. {page.items.length === 0 && 'No matching openings in the current feed index.'}</p>}
      {page?.items.map(item => <article className="career-record" key={item.source_id + ':' + item.external_id}>
        <h3>{item.title} · {item.company}</h3>
        <p>{item.location || 'Location unspecified'} · {item.kind} · {item.technical_relevance === 'technical' ? 'Technical signals present' : 'Relevance uncertain'} · {Date.now() - Date.parse(item.checked_at) > 24 * 3600000 ? 'Stale feed observation' : 'Recently observed in employer feed'}</p>
        <p>Last observed {new Date(item.checked_at).toLocaleString()} · first observed {new Date(item.first_seen_at).toLocaleDateString()} · published {item.posted_at ? new Date(item.posted_at).toLocaleDateString() : 'unknown'} · VTU InternYet {item.vtu_registered === null ? 'unknown' : item.vtu_registered ? 'reviewer recorded registered' : 'reviewer recorded unregistered'}</p>
        <p>Skill mentions · {item.skill_ids.map(id => findSkill(id)?.title ?? id).join(', ') || 'No exact registry matches'}</p>
        {item.requirements.length > 0 && <details><summary>Source requirement excerpts</summary><ul>{item.requirements.map((line, i) => <li key={i}>{line}</li>)}</ul></details>}
        <div className="learning-actions">
          <a href={item.url} target="_blank" rel="noreferrer">Open official listing</a>
          {onSave && <button onClick={() => setMessage(onSave(item) ? 'Added to your private application draft. Save the career plan below.' : 'This listing is already in your application draft.')}>Add to application draft</button>}
          {onCompare && <button onClick={() => {onCompare(item);setMessage('Selected for your CareerLens comparison.');}}>Compare in CareerLens</button>}
          {signedIn && <button onClick={() => { setReportUrl(item.url); setReportKind('incorrect'); }}>Report listing</button>}
        </div>
        {reviewer && <label>Reviewer-recorded VTU registration<select value={item.vtu_registered === null ? 'unknown' : String(item.vtu_registered)} onChange={e => {
          const registered = e.target.value === 'unknown' ? null : e.target.value === 'true';
          void perform(async () => { await api.post(base + '/review/vtu', { sourceId: item.source_id, externalId: item.external_id, registered }); setPage(await loadPage(filter)); });
        }}><option value="unknown">Unknown</option><option value="true">Registered (checked)</option><option value="false">Unregistered (checked)</option></select></label>}
      </article>)}
      {page?.next != null && <button onClick={() => void perform(async () => {
        const next = await loadPage(filter, page.next!);
        setPage({ ...next, items: [...page.items, ...next.items.filter(item => !page.items.some(prior => prior.source_id === item.source_id && prior.external_id === item.external_id))] });
      })}>Load more opportunities</button>}
      {signedIn && <details><summary>Suggest or report an opportunity</summary>
        <label>Official or reported listing URL<input type="url" value={reportUrl} maxLength={2048} onChange={e => setReportUrl(e.target.value)}/></label>
        <label>Report type<select value={reportKind} onChange={e => setReportKind(e.target.value)}><option value="suggestion">Suggest an opening or source</option><option value="scam">Suspected scam</option><option value="closed">Closed listing</option><option value="incorrect">Incorrect details</option></select></label>
        <label>Reason or source evidence<textarea maxLength={2000} value={reportNote} onChange={e => setReportNote(e.target.value)}/></label>
        <button disabled={!reportUrl || reportNote.trim().length < 3} onClick={() => void perform(sendReport)}>Submit for moderation</button>
      </details>}
      {reviewer && <details><summary>Opportunity source moderation</summary>
        <button onClick={() => void perform(refreshQueue)}>Load reviewer queue</button>
        {queue && <>
          <h3>Register a reviewed employer board</h3>
          <label>Employer name<input maxLength={160} value={source.company} onChange={e => setSource({ ...source, company: e.target.value, attested: false })}/></label>
          <label>Supported adapter<select value={source.adapter} onChange={e => setSource({ ...source, adapter: e.target.value, attested: false })}><option value="greenhouse">Greenhouse</option><option value="lever">Lever (global)</option></select></label>
          <label>Board identifier<input value={source.board} maxLength={100} onChange={e => setSource({ ...source, board: e.target.value, attested: false })}/></label>
          <label>Official employer careers URL<input type="url" maxLength={2048} value={source.officialUrl} onChange={e => setSource({ ...source, officialUrl: e.target.value, attested: false })}/></label>
          <label>Review note (ownership, permitted access)<textarea maxLength={2000} value={source.note} onChange={e => setSource({ ...source, note: e.target.value, attested: false })}/></label>
          <label className="learning-check"><input type="checkbox" checked={source.attested} onChange={e => setSource({ ...source, attested: e.target.checked })}/>I checked the employer's official link to this board and permission for this public feed integration.</label>
          <button disabled={!source.attested || source.note.trim().length < 12} onClick={() => void perform(async () => {
            await api.post(base + '/review/sources', source); setSource(emptySource); await refreshQueue(); setMessage('Source approved. Synchronize it to populate listings.');
          })}>Approve source</button>
          {queue.sources.map(src => <article className="career-record" key={src.id}>
            <h4>{src.company} · {src.adapter}/{src.board} · {src.enabled ? 'Enabled' : 'Disabled'}</h4>
            <p>Last complete sync {src.checked_at ? new Date(src.checked_at).toLocaleString() : 'never'}. {src.failure}</p><p>{src.review_note}</p>
            <button disabled={!src.enabled} onClick={() => void perform(async () => {
              const result = await api.post<{ status: string; count: number }>(base + '/review/sources/' + src.id + '/sync', {}, { timeoutMs: 30000 });
              setMessage('Sync ' + result.status + ' · ' + result.count + ' listings. A source can be refreshed once every 30 minutes.'); await refreshQueue(); await search();
            })}>Synchronize now</button>{' · '}
            <button disabled={!src.enabled} onClick={() => void perform(async () => {
              await api.post(base + '/review/sources/' + src.id + '/disable', {}); await refreshQueue(); await search();
            })}>Disable source</button>
            {!src.enabled && <button disabled={!source.attested || source.note.trim().length < 12 || source.board.toLowerCase() !== src.board || source.adapter !== src.adapter} onClick={() => void perform(async () => {
              await api.post(base + '/review/sources/' + src.id + '/enable', { attested: true, note: source.note }); setSource(emptySource); await refreshQueue(); await search();
            })}>Reapprove source using matching board and review note above</button>}
          </article>)}
          <h3>Pending reports</h3>
          <label>Moderation resolution<textarea maxLength={2000} value={resolution} onChange={e => setResolution(e.target.value)}/></label>
          {queue.reports.map(report => <article className="career-record" key={report.id}>
            <p>{report.kind} · {report.url}</p><p>{report.note}</p>
            <button disabled={resolution.trim().length < 12} onClick={() => void perform(async () => {
              const result = await api.post<{count:number}>(base + '/review/suppress', {url:report.url,note:resolution}); await search(); setMessage(result.count + ' indexed listing(s) hidden from discovery. Record the report resolution separately.');
            })}>Hide matching listing from discovery</button>
            {['resolved', 'dismissed'].map(status => <button key={status} disabled={resolution.trim().length < 12} onClick={() => void perform(async () => {
              await api.post(base + '/review/reports/' + report.id, { status, note: resolution }); setResolution(''); await refreshQueue();
            })}>{status === 'resolved' ? 'Resolve report' : 'Dismiss report'}</button>)}
          </article>)}
          <details><summary>Recent feed refresh history</summary>{queue.history.map(entry => <p key={entry.source_id + entry.attempted_at}>
            {queue.sources.find(src => src.id === entry.source_id)?.company ?? entry.source_id} · {new Date(entry.attempted_at).toLocaleString()} · {entry.status} · {entry.listing_count} listings
          </p>)}</details>
        </>}
      </details>}
    </fieldset>
  </section>;
}
