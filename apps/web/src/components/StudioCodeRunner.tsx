import { useEffect, useRef, useState } from 'react';
import type { StudioRun } from '../lib/studioRunner';

const example = `function total(items) {
  let sum = 0;
  for (const item of items) {
    sum += item;
  }
  return sum;
}

print(total([2, 3, 4]));
check(total([]), 0);`;

export function StudioCodeRunner({ recoveryKey }: { recoveryKey: string }) {
  const [source,setSource] = useState(()=>{
    try { return sessionStorage.getItem(recoveryKey) ?? example; } catch { return example; }
  });
  const [result,setResult] = useState<StudioRun|null>(null);
  const [running,setRunning] = useState(false);
  const current = useRef<Worker|null>(null);
  const timer = useRef<number|undefined>(undefined);

  useEffect(()=>()=>{
    current.current?.terminate();
    window.clearTimeout(timer.current);
  },[]);

  function execute() {
    if (current.current || !source.trim()) return;
    setResult(null);
    setRunning(true);
    const finish = (output: StudioRun) => {
      window.clearTimeout(timer.current);
      current.current?.terminate();
      current.current = null;
      setResult(output);
      setRunning(false);
    };
    try {
      const worker = new Worker(new URL('../lib/studioRunner.worker.ts',import.meta.url),{ type:'module' });
      current.current = worker;
      worker.onmessage = (event: MessageEvent<StudioRun>)=>finish(event.data);
      worker.onerror = ()=>finish({ lines:[],error:'The practice runner could not start. You can keep editing your code.' });
      timer.current = window.setTimeout(()=>finish({ lines:[],error:'The practice run timed out. Try a smaller input.' }),3000);
      worker.postMessage(source);
    } catch {
      finish({ lines:[],error:'Browser execution is unavailable. You can keep editing your code.' });
    }
  }

  return <details className="learning-panel">
    <summary>JavaScript practice runner</summary>
    <p className="learning-meta">Practise locally in your browser. Runs are not graded.</p>
    <details className="learner-detail"><summary>Supported syntax and helpers</summary><p>Variables, conditions, loops, functions, strings and lists. Use <code>print(value)</code> for output, <code>check(actual, expected)</code> to compare, and <code>append(list, item)</code> for a new list. Arithmetic helpers: <code>floor</code>, <code>ceil</code>, <code>abs</code>, <code>min</code>, <code>max</code>.</p></details>
    <label htmlFor="studio-code">Practice JavaScript</label>
    <textarea id="studio-code" value={source} maxLength={6000} spellCheck={false} autoCapitalize="off" onChange={event=>{
      setSource(event.target.value);
      try { sessionStorage.setItem(recoveryKey,event.target.value); } catch { /* Editing remains available. */ }
    }}/>
    <button type="button" disabled={running||!source.trim()} onClick={execute}>{running?'Running…':'Run practice code'}</button>
    {result && <div role="status"><pre aria-label="Practice output">{result.lines.join('\n')||(!result.error?'Run completed. Use print() to inspect a value.':'')}</pre>{result.error&&<p>{result.error}</p>}</div>}
  </details>;
}
