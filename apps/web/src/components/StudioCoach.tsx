import { useEffect, useRef, useState } from 'react';

type Mode = 'concept' | 'debug';
type Coaching = { source:'ai'|'lesson';text:string };

export function StudioCoach({ enabled, locked, ask }: {
  enabled: boolean;
  locked: boolean;
  ask: (question: string, mode: Mode, signal: AbortSignal) => Promise<Coaching>;
}) {
  const [mode,setMode] = useState<Mode>('concept');
  const [question,setQuestion] = useState('');
  const [reply,setReply] = useState<Coaching|null>(null);
  const [error,setError] = useState('');
  const [waiting,setWaiting] = useState(false);
  const request = useRef<AbortController|null>(null);
  useEffect(()=>()=>request.current?.abort(),[]);

  if (!enabled) return null;
  return <details className="learning-panel">
    <summary>Studio AI coach</summary>
    {locked ? <p>Submit your own practice attempt first, or ask a concept question from the lesson.</p> : <form onSubmit={event=>{
      event.preventDefault();
      if(waiting || question.trim().length<3) return;
      const active = new AbortController();
      request.current = active;
      setWaiting(true);
      setError('');
      setReply(null);
      void ask(question.trim(),mode,active.signal).then(value=>{
        if (!active.signal.aborted) setReply(value);
      }).catch(reason=>{
        if (!active.signal.aborted) setError(reason instanceof Error ? reason.message : 'Coaching is temporarily unavailable.');
      }).finally(()=>{ if(!active.signal.aborted) setWaiting(false); });
    }}>
      <p>Your question and a short excerpt from this lesson go to the AI provider. Describe the concept or symptom without sharing private data.</p>
      <label>Type of help<select value={mode} disabled={waiting} onChange={event=>setMode(event.target.value==='debug'?'debug':'concept')}>
        <option value="concept">Explain a concept</option><option value="debug">Suggest a debugging check</option>
      </select></label>
      <label htmlFor="studio-coach-question">Question about this lesson</label>
      <textarea id="studio-coach-question" maxLength={600} value={question} disabled={waiting} onChange={event=>setQuestion(event.target.value)}/>
      <button disabled={waiting||question.trim().length<3}>{waiting?'Asking…':'Ask Studio coach'}</button>
      {error&&<p role="alert">{error}</p>}
      {reply&&<div role="status" className="learning-help-output"><strong>{reply.source==='ai'?'AI coaching':'From the lesson'}</strong>{'\n\n'}{reply.text}</div>}
    </form>}
  </details>;
}
