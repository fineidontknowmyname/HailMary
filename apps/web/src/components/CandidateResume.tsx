import { useEffect, useState } from 'react';
import { findSkill, skills } from '@hailmary/types/competencies.cjs';
import type { ResumeAnalysis, ResumeInput, ResumeVersion } from '@hailmary/types/src/candidate';
import { api } from '../lib/api';
import { extractResume } from '../lib/resumeImport';

const base = '/api/career-intelligence/resume';
const empty: ResumeInput = { text: '', format: 'text', targetRole: '', targetSkills: [] };
const title = (id: string) => findSkill(id)?.title ?? id;

export function CandidateResume() {
  const [input, setInput] = useState<ResumeInput>(empty);
  const [analysis, setAnalysis] = useState<ResumeAnalysis | null>(null);
  const [versions, setVersions] = useState<ResumeVersion[]>([]);
  const [compare, setCompare] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    void api.get<ResumeVersion[]>(base, { signal: controller.signal }).then(setVersions).catch(e => {
      if (!controller.signal.aborted) setError(e.message);
    });
    return () => controller.abort();
  }, []);
  const update = (patch: Partial<ResumeInput>) => { setInput(current => ({ ...current, ...patch })); setAnalysis(null); setConsent(false); };
  async function action(fn: () => Promise<void>) {
    setBusy(true); setError(''); setMessage('');
    try { await fn(); } catch (e) { setError(e instanceof Error ? e.message : 'Request failed.'); } finally { setBusy(false); }
  }
  async function save() {
    const saved = await api.post<ResumeVersion>(base, { ...input, consent: true });
    setAnalysis(saved.analysis);
    setVersions(current => [saved, ...current.filter(v => v.id !== saved.id)]);
    setConsent(false);
    setMessage('Private resume version saved.');
  }
  function exportVersions() {
    const href = URL.createObjectURL(new Blob([JSON.stringify(versions, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a'); link.href = href; link.download = 'hailmary-resume-versions.json'; link.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }
  const prior = versions.find(v => v.id === compare);
  return <details className="reference-panel p-4 mb-4">
    <summary className="font-bold">Resume analysis and private versions</summary>
    <p className="my-3">Extract text locally from a PDF, DOCX or TXT file, then check the reading order and correct your text. Analysis sends only the corrected text to HailMary. It uses a document-quality rubric and skill mentions without generative AI.</p>
    {error && <p role="alert">{error}</p>}{message && <p role="status">{message}</p>}
    <fieldset disabled={busy} className="space-y-3">
      <label className="block">Import resume <input type="file" accept=".pdf,.docx,.txt" onChange={event => {
        const file = event.target.files?.[0]; event.target.value = '';
        if (file) void action(async () => { update(await extractResume(file)); setMessage('Extracted locally. Correct the text before analyzing.'); });
      }}/></label>
      <label className="block">Corrected resume text<textarea className="reference-input w-full" rows={9} value={input.text} maxLength={18000} onChange={e => update({ text: e.target.value })}/></label>
      <label className="block">Target role (optional)<input className="reference-input w-full" value={input.targetRole} maxLength={160} onChange={e => update({ targetRole: e.target.value })}/></label>
      <label className="block">Target skills (up to 10)<select className="reference-input w-full" multiple size={5} value={input.targetSkills} onChange={e => update({ targetSkills: Array.from(e.target.selectedOptions).map(o => o.value).slice(0, 10) })}>
        {skills.map(skill => <option key={skill.id} value={skill.id}>{skill.title}</option>)}
      </select></label>
      <button className="reference-primary px-3 py-2" disabled={input.text.trim().length < 40} onClick={() => void action(async () => {
        setAnalysis(await api.post<ResumeAnalysis>(base + '/preview', input));
      })}>Analyze corrected text</button>
      {analysis && <section className="space-y-2">
        <h3 className="font-bold">Resume Quality Index · {analysis.score}/100</h3>
        <p>{analysis.parseability} This index describes the document only; skill mentions, eligibility, ability and hiring outcomes are separate.</p>
        <ul className="space-y-1">{analysis.quality.map(row => <li key={row.name}>{row.name} · {row.points}/{row.maximum}. {row.points < row.maximum && row.suggestion}</li>)}</ul>
        <h4>Extracted sections</h4>{analysis.sections.map((section, i) => <details key={i}><summary>{section.name}</summary>{section.lines.map((line, j) => <p key={j} className="break-words">{line}</p>)}</details>)}
        <h4>Skill mentions</h4>{analysis.skills.map(skill => <p key={skill.skillId}>{title(skill.skillId)} · {skill.excerpt}</p>)}
        {!analysis.skills.length && <p>No recognised mentions in mapped sections; ability is unknown.</p>}
        {analysis.target.length > 0 && <><h4>Target role · {input.targetRole || 'Selected skills'}</h4>{analysis.target.map(row => <p key={row.skillId}>{title(row.skillId)} · {row.mentioned ? 'Mentioned in resume' : 'Not mentioned — evidence unknown'}</p>)}</>}
        {analysis.dates.length > 0 && <p>Education and experience date mentions · {analysis.dates.join(', ')}. Confirm these dates in context.</p>}
        <label className="flex gap-2"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)}/>I checked the text and consent to storing this private resume version on my account.</label>
        <button className="reference-primary px-3 py-2" disabled={!consent} onClick={() => void action(save)}>Save private version</button>
      </section>}
      <h3 className="font-bold">Saved versions</h3>
      {!versions.length && <p>No resume versions saved.</p>}
      {versions.map(version => <article key={version.id} className="border-t py-2 space-y-2">
        <p>{new Date(version.created_at).toLocaleString()} · {version.input.targetRole || 'General'} · {version.analysis.score}/100</p>
        <button onClick={() => { setInput(version.input); setAnalysis(version.analysis); setConsent(false); }}>Load version</button>{' · '}
        <button onClick={() => { if (window.confirm('Delete this private resume version permanently?')) void action(async () => {
          await api.delete(base + '/' + version.id); setVersions(current => current.filter(v => v.id !== version.id)); if (compare === version.id) setCompare('');
        }); }}>Delete version</button>
      </article>)}
      {versions.length > 0 && <><label className="block">Compare current analysis with<select className="reference-input w-full" value={compare} onChange={e => setCompare(e.target.value)}>
        <option value="">Choose saved version</option>{versions.map(v => <option key={v.id} value={v.id}>{new Date(v.created_at).toLocaleString()} · {v.input.targetRole || 'General'}</option>)}
      </select></label>
        {prior && analysis && <div><p>Document index · {prior.analysis.score} → {analysis.score} (rubrics {prior.analysis.rubricVersion} / {analysis.rubricVersion})</p>
          <p>New mentions · {analysis.skills.filter(s => !prior.analysis.skills.some(p => p.skillId === s.skillId)).map(s => title(s.skillId)).join(', ') || 'None'}</p>
          <p>Removed mentions · {prior.analysis.skills.filter(s => !analysis.skills.some(p => p.skillId === s.skillId)).map(s => title(s.skillId)).join(', ') || 'None'}</p></div>}
        <button onClick={exportVersions}>Export saved versions (JSON)</button></>}
    </fieldset>
  </details>;
}
