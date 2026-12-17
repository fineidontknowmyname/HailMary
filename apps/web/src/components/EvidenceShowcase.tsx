import { useEffect, useState } from 'react';
import type { ShowcaseChoice, ShowcaseClaim, ShowcaseTarget } from '@hailmary/types/src/evidenceShowcase';
import { api } from '../lib/api';

export function EvidenceShowcase({target,onChange,onResolved,onSelectionChanging,disabled=false}:{target:ShowcaseTarget;onChange?:(claims:ShowcaseClaim[])=>void;onResolved?:(claims:ShowcaseClaim[])=>void;onSelectionChanging?:()=>void;disabled?:boolean}) {
  const [choices,setChoices]=useState<ShowcaseChoice[]>([]),[error,setError]=useState(''),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[reload,setReload]=useState(0);
  useEffect(()=>{
    let live=true;setLoading(true);setError('');onChange?.([]);
    api.get<ShowcaseChoice[]>('/api/portfolio/showcase/current').then(items=>{
      if(!live)return;setChoices(items);const claims=items.filter(i=>i[target]&&i[`${target}Eligible`]&&i.claim).map(i=>i.claim!);onChange?.(claims);onResolved?.(claims);
    }).catch(()=>{if(live){setChoices([]);onResolved?.([]);setError('Evidence could not be loaded. No evidence claims are included.');}}).finally(()=>{if(live)setLoading(false);});
    return()=>{live=false;};
  },[target,reload,onChange,onResolved]);
  useEffect(()=>{const refresh=()=>{if(document.visibilityState==='visible')setReload(v=>v+1);};window.addEventListener('focus',refresh);return()=>window.removeEventListener('focus',refresh);},[]);
  async function change(item:ShowcaseChoice,enabled:boolean){setSaving(true);setError('');onSelectionChanging?.();onChange?.([]);try{await api.post('/api/portfolio/showcase/current',{key:item.key,target,enabled});setReload(v=>v+1);}catch(e){setError(e instanceof Error?e.message:'Could not save your choice. Refresh evidence before retrying.');}finally{setSaving(false);}}
  return <section className="reference-panel evidence-showcase p-4 space-y-3" aria-label="Evidence showcase"><h2 className="font-semibold">Reviewed learning evidence</h2><p className="text-sm">Choose evidence to include in your {target==='portfolio'?'portfolio':'resume'}.</p><details className="learner-detail"><summary>What can be shared?</summary><p>Only current human-supported evidence is eligible. Competency support also requires delayed independent transfer. Private notes, attempts and reviewer details are never shared. Exported PDFs are snapshots.</p></details>
    {loading?<p role="status">Checking current evidence...</p>:<>{error&&<p role="alert">{error}</p>}{!choices.length&&!error&&<p>No supported evidence available yet. Complete learning and human review first.</p>}{choices.map(item=><article key={item.key} className="evidence-choice"><h3 className="font-semibold">{item.claim?.title??'Previously selected evidence — unavailable'}</h3>{item.claim&&<p>{item.claim.detail} · {item.claim.version}</p>}<label className="flex items-start gap-3"><input type="checkbox" checked={item[target]} disabled={disabled||saving||(!item[target]&&!item[`${target}Eligible`])} onChange={e=>void change(item,e.target.checked)}/><span>{target==='portfolio'?'Include when portfolio is public':'Include in resume PDF'}{!item[`${target}Eligible`]?' (currently hidden; project sync or current evidence required)':''}</span></label></article>)}</>}
    <button disabled={disabled||loading||saving} className="reference-outline px-3 py-2" onClick={()=>setReload(v=>v+1)}>Refresh evidence</button>
  </section>;
}
