import { useState } from 'react';
import type { ResearchDataset, ResearchPosting, ResearchPreview, MarketInsight } from '@hailmary/types/src/cre';
import { findSkill } from '@hailmary/types/competencies.cjs';
import { api } from '../lib/api';

const base='/api/cre/review';
const headers={
  companies:['companies.csv','employer_id,name'],
  sources:['sources.csv','source_id,url,method,permission,permission_evidence,verified_at'],
  jobs:['jobs.csv','job_id,employer_id,source_id,title,role,cohort,region,location,work_mode,experience,posted_at,collected_at,source_url,status_at_collection'],
  skills:['job_skills.csv','job_id,canonical_skill,original_skill,requirement_type,alternative_group,evidence,confidence'],
  requirements:['job_requirements.csv','job_id,requirement_type,text,evidence'],
  manifest:['manifest.json',''],
  report:['research_report.md',''],
} as const;
type ImportKey=keyof typeof headers;
type AuditView={dataset:ResearchDataset;items:ResearchPosting[];employers:{id:string;name:string}[];sources:{id:string;url:string;method:string;permission_evidence:string;verified_at:string}[];history:{id:string;action:string;note:string;reviewed_at:string}[];report:string;reviewNote:string|null;insight:MarketInsight;next:number|null};
type ReviewDataset=ResearchDataset&{review_note?:string;review_metrics?:{checkedRecords:number;correctRecords:number;missedSkillMentions:number;falseSkillMentions:number}};
export function CreResearchReview({ onChanged }: { onChanged:()=>void }) {
  const [files,setFiles]=useState<Partial<Record<ImportKey,string>>>({});
  const [preview,setPreview]=useState<ResearchPreview|null>(null);
  const [attested,setAttested]=useState(false);
  const [datasets,setDatasets]=useState<ReviewDataset[]>([]);
  const [selected,setSelected]=useState('');
  const [audit,setAudit]=useState<AuditView|null>(null);
  const [offset,setOffset]=useState(0);
  const [note,setNote]=useState('');
  const [metrics,setMetrics]=useState({checkedRecords:0,correctRecords:0,missedSkillMentions:0,falseSkillMentions:0});
  const [reviewed,setReviewed]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  async function perform(fn:()=>Promise<void>){setBusy(true);setError('');setMessage('');try{await fn();}catch(e){setError(e instanceof Error?e.message:'Research operation failed.');}finally{setBusy(false);}}
  async function queue(){setDatasets(await api.get<ReviewDataset[]>(base+'/datasets'));}
  async function inspect(id:string,from=0){setAudit(await api.get<AuditView>(base+'/datasets/'+id+'?offset='+from));setOffset(from);}
  async function template(){
    const {zipSync,strToU8}=await import('fflate');
    const payload:Record<string,Uint8Array>={};
    for(const [key,[filename,header]] of Object.entries(headers)){
      const content=key==='manifest'?JSON.stringify({schemaVersion:'cre-1',role:'backend-engineering',stage:'validation',validationId:null,samplingMethod:'Describe actual sampling and source coverage',limitations:'Record known sampling and extraction limitations'},null,2)
        :key==='report'?'# Research report\nDescribe source permissions, records, exclusions, missing fields and independent cross-check.\n':header+'\n';
      payload[filename]=strToU8(content);
    }
    const zipped=zipSync(payload),url=URL.createObjectURL(new Blob([new Uint8Array(zipped)],{type:'application/zip'}));
    const link=document.createElement('a');link.href=url;link.download='cre-research-import-template.zip';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  const current=datasets.find(d=>d.id===selected);
  const ready=Object.keys(headers).every(key=>typeof files[key as ImportKey]==='string');
  const countValid=Boolean(current&&metrics.checkedRecords>0&&metrics.checkedRecords<=current.record_count&&metrics.correctRecords>=0&&metrics.correctRecords<=metrics.checkedRecords&&metrics.missedSkillMentions>=0&&metrics.falseSkillMentions>=0&&Object.values(metrics).every(Number.isInteger));
  return <details className="learning-panel" aria-label="CRE research governance">
    <summary>Dataset and governance · reviewer</summary>
    <p>Import 100 unique postings for one role, review the actual sources, then import a separate 500-posting dataset with that accepted validation ID. Both use historical recruitment evidence and require permission to store it.</p>
    {error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
    <fieldset disabled={busy}>
      <div className="learning-actions"><button onClick={()=>void perform(template)}>Download empty CSV and manifest templates</button><button onClick={()=>void perform(queue)}>Refresh research datasets</button></div>
      {(Object.entries(headers) as [ImportKey,readonly [string,string]][]).map(([key,[filename]])=><label key={key} className="block">
        {filename} {files[key]!==undefined?' · loaded':''}
        <input type="file" accept={key==='manifest'?'.json':key==='report'?'.md,.txt':'.csv'} onChange={e=>{
          const file=e.target.files?.[0];e.target.value='';if(!file)return;
          void perform(async()=>{if(file.size>2_500_000)throw new Error('File exceeds 2.5 MB.');setFiles(old=>({...old,[key]:undefined}));setPreview(null);setAttested(false);const value=await file.text();setFiles(old=>({...old,[key]:value}));});
        }}/>
      </label>)}
      <button disabled={!ready} onClick={()=>void perform(async()=>{
        if(Object.values(files).reduce((n,s)=>n+(s?.length??0),0)>4_000_000)throw new Error('Import bundle exceeds the supported size.');
        setPreview(await api.post<ResearchPreview>(base+'/import/preview',{files},{timeoutMs:60000}));setAttested(false);
      })}>Validate research import</button>
      {preview&&<section className="career-record"><h3>Import validation result</h3><p>{preview.stage} · {preview.role} · {preview.records} unique postings · {preview.employers} employers · {preview.sources} sources</p>
        <p>{preview.missingDates} undated postings · {preview.unmappedMentions} unmapped skill mentions · {preview.lowConfidenceMentions} low-confidence mentions · {preview.possibleDuplicates} potential duplicate records to investigate</p>
        <p>Fingerprint {preview.fingerprint.slice(0,16)}…</p>
        <label className="learning-check"><input type="checkbox" checked={attested} onChange={e=>setAttested(e.target.checked)}/>I checked the source provenance and storage permission evidence, and reviewed potential duplicate records.</label>
        <button disabled={!attested} onClick={()=>void perform(async()=>{const result=await api.post<{id:string}>(base+'/import',{files,fingerprint:preview.fingerprint,attested:true},{timeoutMs:60000});setMessage('Dataset imported for review.');setPreview(null);setAttested(false);setFiles({});await queue();setSelected(result.id);await inspect(result.id);})}>Import validated research dataset</button>
      </section>}
      <h3>Research review gates</h3>
      <label>Dataset<select value={selected} onChange={e=>{setSelected(e.target.value);setAudit(null);setNote('');setReviewed(false);setMetrics({checkedRecords:0,correctRecords:0,missedSkillMentions:0,falseSkillMentions:0});if(e.target.value)void perform(()=>inspect(e.target.value));}}>
        <option value="">Choose a research dataset</option>{datasets.map(d=><option key={d.id} value={d.id}>{d.role} · {d.record_count} · {d.status}</option>)}
      </select></label>
      {current&&<><p>Dataset ID <code className="break-all">{current.id}</code></p><p>{current.manifest.samplingMethod} · {current.manifest.limitations}</p>
        {current.review_note&&<p>Review note · {current.review_note}</p>}
        {current.review_metrics&&<p>Audit · {current.review_metrics.correctRecords}/{current.review_metrics.checkedRecords} accurate records · {current.review_metrics.missedSkillMentions} missed and {current.review_metrics.falseSkillMentions} incorrect mentions</p>}
        {audit&&<><details><summary>Research report and source permissions</summary><p className="whitespace-pre-wrap break-words">{audit.report}</p>{audit.sources.map(s=><p key={s.id}><a href={s.url} target="_blank" rel="noreferrer">{s.id}</a> · {s.method} · checked {s.verified_at} · {s.permission_evidence}</p>)}</details>
          <p>Record {offset+1}–{offset+audit.items.length} of {current.record_count}. Review original sources and extraction evidence.</p>
          {audit.items.map(p=><details className="career-record" key={p.id}><summary>{p.title} · {audit.employers.find(e=>e.id===p.employer_id)?.name} · {p.region}</summary>
            <p>{p.cohort} · published {p.posted_at??'unknown'} · collected {p.collected_at} · {p.status_at_collection} at collection</p>
            <a href={p.source_url} target="_blank" rel="noreferrer">Original source evidence</a>
            {p.skills.map((s,i)=><p key={i}>{findSkill(s.skill_id??'')?.title??s.original} · {s.kind} {s.alternative_group} · {s.confidence} · {s.evidence}</p>)}
            {p.requirements.map((r,i)=><p key={i}>{r.kind} · {r.text} · {r.evidence}</p>)}
          </details>)}
          <div className="learning-actions"><button disabled={offset===0} onClick={()=>void perform(()=>inspect(selected,Math.max(0,offset-20)))}>Previous records</button><button disabled={audit.next===null} onClick={()=>void perform(()=>inspect(selected,audit.next!))}>Next records</button></div>
          <p>Default 90-day preview · {audit.insight.count} dated postings · {audit.insight.employers} employers · {audit.insight.coverage} coverage.</p>
          {audit.history.length>0&&<details><summary>Review history</summary>{audit.history.map(event=><p key={event.id}>{event.action} · {new Date(event.reviewed_at).toLocaleString()} · {event.note}</p>)}</details>}
        </>}
        {current.status==='imported'&&<div className="career-dates">{(Object.keys(metrics) as (keyof typeof metrics)[]).map(key=><label key={key}>{({checkedRecords:'Records independently cross-checked',correctRecords:'Accurate checked records',missedSkillMentions:'Missed skill mentions',falseSkillMentions:'Incorrect skill mentions'})[key]}
          <input type="number" min={0} value={metrics[key]} onChange={e=>{setMetrics({...metrics,[key]:Number(e.target.value)});setReviewed(false);}}/></label>)}</div>}
        {(current.status==='imported'||current.status==='active')&&<>
          <label>Review findings and remaining limitations<textarea value={note} maxLength={2000} onChange={e=>{setNote(e.target.value);setReviewed(false);}}/></label>
          <label className="learning-check"><input type="checkbox" checked={reviewed} onChange={e=>setReviewed(e.target.checked)}/>I personally reviewed the research evidence and recorded the findings above.</label>
          <button disabled={!reviewed||note.trim().length<20||current.status==='imported'&&!countValid} onClick={()=>void perform(async()=>{
            const action=current.status==='active'?'retire':current.stage==='validation'?'accept-validation':'activate-pilot';
            await api.post(base+'/datasets/'+current.id,{action,note,metrics,attested:true});setMessage('Research gate updated.');setReviewed(false);setNote('');await queue();await inspect(current.id);onChanged();
          })}>{current.status==='active'?'Retire pilot':current.stage==='validation'?'Accept 100-record validation':'Activate 500-posting pilot'}</button>
        </>}
      </>}
    </fieldset>
  </details>;
}
