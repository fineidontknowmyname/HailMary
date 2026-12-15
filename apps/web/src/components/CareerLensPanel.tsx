import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { findSkill } from '@hailmary/types/competencies.cjs';
import type { Opportunity } from '@hailmary/types/src/candidate';
import type { CareerMatch, CreRecommendation, MarketInsight, MarketSegment, ResearchDataset, SkillAlignment } from '@hailmary/types/src/cre';
import { api } from '../lib/api';
import { IndustryIntelligence } from './IndustryIntelligence';
import { CreResearchReview } from './CreResearchReview';
import { CareerLearningGoals, CreateCareerLearningGoal } from './CareerLearningGoals';

const base='/api/cre';
const skillTitle=(id:string)=>findSkill(id)?.title??id;
const evidenceLabel={supported:'Current reviewed evidence',stale:'Older evidence — reassess','review-pending':'Review or transfer pending',unknown:'Evidence unknown'};
type ResumeChoice={id:string;created_at:string;role:string;score:number};
type Props={signedIn:boolean;selected:Opportunity|null;role:string;jd:string;sourceUrl:string};
export function CareerLensPanel(props:Props){
  return <section id="careerlens" className="learning-panel" aria-label="CareerLens">
    <h2>CareerLens</h2>
    <p className="learning-meta">Compare a role against your resume and learning evidence.</p>
    <details className="learner-detail"><summary>Job boards & career tools</summary><nav className="learning-actions" aria-label="Career gateway">
      <a href="https://www.linkedin.com/jobs/" target="_blank" rel="noreferrer">LinkedIn Jobs</a>
      <a href="https://www.naukri.com/" target="_blank" rel="noreferrer">Naukri</a>
      <a href="https://wellfound.com/jobs" target="_blank" rel="noreferrer">Wellfound</a>
      <Link to="/resume">Resume Builder</Link><Link to="/missions">Mission Log</Link><Link to="/portfolio">Portfolio</Link>
    </nav></details>
    {props.signedIn?<PrivateCareerLens {...props}/>:<p>Sign in to compare your private evidence and access the role research pilot.</p>}
  </section>;
}
function PrivateCareerLens({selected,role,jd,sourceUrl}:Props){
  const [status,setStatus]=useState<{enabled:boolean;reviewer:boolean}|null>(null);
  const [resumes,setResumes]=useState<ResumeChoice[]>([]);
  const [resumeId,setResumeId]=useState('');
  const [datasets,setDatasets]=useState<ResearchDataset[]>([]);
  const [datasetId,setDatasetId]=useState('');
  const [segment,setSegment]=useState<MarketSegment>({cohort:'all',region:'',days:90,asOf:new Date().toISOString().slice(0,10)});
  const [hours,setHours]=useState(12);
  const [goal,setGoal]=useState('general-engineering');
  const [result,setResult]=useState<CareerMatch|null>(null);
  const [matchKey,setMatchKey]=useState('');
  const [matchSource,setMatchSource]=useState<Record<string,unknown>|null>(null);
  const [market,setMarket]=useState<MarketInsight|null>(null);
  const [recommendation,setRecommendation]=useState<CreRecommendation|null>(null);
  const [snapshotKey,setSnapshotKey]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const key=JSON.stringify([datasetId,segment,hours,goal,resumeId]);
  const matchInput=JSON.stringify([resumeId,selected?.source_id,selected?.external_id,role,jd,sourceUrl]);
  useEffect(()=>{
    const controller=new AbortController();
    void Promise.all([
      api.get<{enabled:boolean;reviewer:boolean}>(base+'/status',{signal:controller.signal}),
      api.get<ResumeChoice[]>(base+'/resumes',{signal:controller.signal}),
      api.get<ResearchDataset[]>(base+'/datasets',{signal:controller.signal}),
    ]).then(([s,r,d])=>{if(!controller.signal.aborted){setStatus(s);setResumes(r);setDatasets(d);setDatasetId(d[0]?.id??'');}})
      .catch(e=>{if(!controller.signal.aborted)setError(e.message);});
    return()=>controller.abort();
  },[]);
  async function perform(fn:()=>Promise<void>){setBusy(true);setError('');try{await fn();}catch(e){setError(e instanceof Error?e.message:'CareerLens unavailable.');}finally{setBusy(false);}}
  async function compare(useListing:boolean){
    const input=useListing&&selected?{sourceId:selected.source_id,externalId:selected.external_id,resumeId:resumeId||null}:{role,jd,sourceUrl,resumeId:resumeId||null};
    setResult(await api.post<CareerMatch>(base+'/match',input));setMatchKey(matchInput);
    setMatchSource(useListing&&selected?{kind:'opportunity',sourceId:selected.source_id,externalId:selected.external_id}:{kind:'manual',role,jd,sourceUrl});
  }
  async function refreshDatasets(){
    const values=await api.get<ResearchDataset[]>(base+'/datasets');setDatasets(values);setDatasetId(old=>values.some(d=>d.id===old)?old:values[0]?.id??'');setMarket(null);setRecommendation(null);
  }
  return <div className="space-y-4">
    {error&&<p role="alert">{error}</p>}
    <fieldset disabled={busy}>
      <h3>Compare a role</h3><div className="learning-form-grid"><label>Resume (optional)<select value={resumeId} onChange={e=>setResumeId(e.target.value)}><option value="">Use learning evidence only</option>{resumes.map(r=><option key={r.id} value={r.id}>{r.role||'General'} · {new Date(r.created_at).toLocaleString()} · document index {r.score}</option>)}</select></label>
      <label>Course goal<select value={goal} onChange={e=>setGoal(e.target.value)}><option value="general-engineering">General engineering</option><option value="backend-development">Backend development</option><option value="data-analysis">Data analysis</option></select></label></div>
      <p>{selected?'Selected listing: '+selected.title+' · '+selected.company:'Choose a listing in Opportunity discovery, or complete the private role and JD draft below.'}</p>
      <div className="learning-actions"><button disabled={!selected} onClick={()=>void perform(()=>compare(true))}>Compare selected opportunity</button>
        <button disabled={!role.trim()||jd.trim().length<10} onClick={()=>void perform(()=>compare(false))}>Compare private role and JD draft</button></div>
      {result&&matchKey===matchInput&&<section className="career-record">
        <h4>{result.title} · {result.company}</h4>
        <p>{result.sourceUrl&&<a href={result.sourceUrl} target="_blank" rel="noreferrer">Source</a>} {result.checkedAt?'· feed observed '+new Date(result.checkedAt).toLocaleString():'· learner-provided text; source unverified'}</p>
        <dl className="learning-summary-grid learning-progress-metrics"><div><dt>Resume document quality</dt><dd>{result.resumeQuality===null?'Not selected':result.resumeQuality+'/100'}</dd></div><div><dt>Skills with current reviewed evidence</dt><dd>{result.skills.filter(s=>s.evidence==='supported').length}/{result.skills.length}</dd></div></dl><p className="learning-meta">Descriptive comparison for preparation, not a readiness or placement prediction.</p>
        {result.unavailableEvidence>0&&<p role="status">{result.unavailableEvidence} enrolment(s) could not be loaded; evidence is incomplete.</p>}
        <Alignment rows={result.skills} hasResume={result.resumeQuality!==null}/>
        {matchSource&&<CreateCareerLearningGoal key={matchKey+JSON.stringify(matchSource)+goal} skills={result.skills} source={matchSource} goalType={goal}/>}
        {result.eligibilityNotes.length>0&&<details><summary>Eligibility wording to verify yourself</summary>{result.eligibilityNotes.map((line,i)=><p key={i}>{line}</p>)}</details>}
        {result.requirementNotes.length>0&&<details><summary>Source requirement excerpts</summary>{result.requirementNotes.map((line,i)=><p key={i}>{line}</p>)}</details>}
      </section>}
      <div className="learning-section-heading"><h3>Market intelligence and learning priorities</h3>{status&&!status.enabled&&<span className="learning-chip">Pilot disabled</span>}</div>
      {status&&!status.enabled&&<details className="learning-disclosure"><summary>Research pilot availability</summary><p>The historical CRE pilot is disabled. Reviewed datasets can be prepared by an authorized reviewer.</p></details>}
      {status?.enabled&&!datasets.length&&<><p className="learning-meta">Market insights are awaiting pilot review.</p><details className="learner-detail"><summary>Release requirements</summary><p>The 100-record import check and 500-posting single-role pilot must be reviewed before market insights are available.</p></details></>}
      {datasets.length>0&&<>
        <label>Role family<select value={datasetId} onChange={e=>setDatasetId(e.target.value)}>{datasets.map(d=><option key={d.id} value={d.id}>{d.role.replaceAll('-',' ')} · {d.record_count} historical postings</option>)}</select></label>
        <div className="career-dates">
          <label>Cohort<select value={segment.cohort} onChange={e=>setSegment({...segment,cohort:e.target.value as MarketSegment['cohort']})}><option value="all">All cohorts</option><option value="internship">Internships</option><option value="entry">Entry-level</option><option value="experienced">Experienced</option><option value="unknown">Unknown experience</option></select></label>
          <label>Region (optional)<input value={segment.region} maxLength={100} placeholder="e.g. india" onChange={e=>setSegment({...segment,region:e.target.value})}/></label>
          <label>Window<select value={segment.days} onChange={e=>setSegment({...segment,days:Number(e.target.value) as MarketSegment['days']})}>{[30,90,180,365].map(n=><option key={n} value={n}>{n} days</option>)}</select></label>
          <label>As of<input type="date" value={segment.asOf} max={new Date().toISOString().slice(0,10)} onChange={e=>setSegment({...segment,asOf:e.target.value})}/></label>
          <label>Study hours available<input type="number" min="0.5" max="160" step="0.5" value={hours} onChange={e=>setHours(Number(e.target.value))}/></label>
        </div>
        <div className="learning-actions"><button onClick={()=>void perform(async()=>{setMarket(await api.get<MarketInsight>(base+'/market/'+datasetId+'?'+new URLSearchParams({cohort:segment.cohort,region:segment.region,days:String(segment.days),asOf:segment.asOf})));setRecommendation(null);setSnapshotKey(key);})}>View market evidence</button>
          <button onClick={()=>void perform(async()=>{const value=await api.post<CreRecommendation>(base+'/recommend',{datasetId,segment,hours,goal,resumeId:resumeId||null});setRecommendation(value);setMarket(value.market);setSnapshotKey(key);})}>Build learning recommendations</button></div>
      </>}
      {market&&snapshotKey===key&&<Market evidence={market}/>}
      {recommendation&&snapshotKey===key&&<section className="career-record"><h4>Prioritized learning actions</h4>
        <div className="learning-metric-banner"><strong>{recommendation.availableHours} hours</strong><span>Available learning time</span></div><details className="learning-disclosure"><summary>How priorities are generated</summary><p>Algorithm {recommendation.algorithmVersion}. Required wording, observed demand and employer coverage guide preparation; unknown competency starts with an assessment.</p></details>
        {recommendation.unavailableEvidence>0&&<p role="status">Learning evidence is incomplete for {recommendation.unavailableEvidence} enrolment(s).</p>}
        {!recommendation.actions.length&&<p>{recommendation.market.coverage==='suppressed'?'Insufficient segment coverage for recommendations.':'No unsupported mapped skills in this segment.'}</p>}
        <ol>{recommendation.actions.map(a=><li className="career-record" key={a.skillId}>
          <strong>{skillTitle(a.skillId)} · {a.action}</strong><p>{a.reason.replaceAll('-',' ')} · {evidenceLabel[a.evidence]} {a.demand!==null?' · '+a.demand+'% observed demand':''}</p>
          {a.modules.length>0?<><p>Reviewed module route</p><ol>{a.modules.map(m=><li key={m.id}>{m.title}</li>)}</ol></>:<p>No current reviewed module route. Check existing learning paths and catalogue coverage.</p>}
          <p>{a.estimatedHours? a.estimatedHours.join('–')+' additional estimated hours':'Effort unknown'} · {a.withinBudget===null?'budget fit uncertain':a.withinBudget?'fits remaining stated hours':'exceeds remaining stated hours'}</p>
          {a.evidenceLinks.map(e=><p key={e.href}><Link to={e.href}>{e.title}</Link></p>)}<Link to={a.courseHref}>Find reusable modules</Link>
        </li>)}</ol><Alignment rows={recommendation.alignment} hasResume={recommendation.resumeQuality!==null}/>
        <CreateCareerLearningGoal key={snapshotKey} skills={recommendation.alignment} source={{kind:'market',datasetId,segment}} goalType={goal}/>
      </section>}
    </fieldset>
    <CareerLearningGoals manage/>
    {status?.reviewer&&<CreResearchReview onChanged={()=>void perform(refreshDatasets)}/>}
  </div>;
}
function Alignment({rows,hasResume}:{rows:SkillAlignment[];hasResume:boolean}){
  return <div className="learning-table-scroll"><table><thead><tr><th>Skill</th><th>Source wording</th><th>Resume mention</th><th>Learning evidence</th></tr></thead><tbody>
    {rows.map(row=><tr key={row.skillId}><td>{skillTitle(row.skillId)}</td><td>{row.requirement}</td><td>{hasResume?(row.resumeMention?'Mentioned':'Unknown'):'No resume selected'}</td><td>{evidenceLabel[row.evidence]}{row.evidenceLinks.map(link=><p key={link.href}><Link to={link.href}>{link.title}</Link></p>)}</td></tr>)}
  </tbody></table>{!rows.length&&<p>No exact canonical skill matches.</p>}</div>;
}
function Market({evidence}:{evidence:MarketInsight}){
  return <section className="career-record"><h4>Historical market evidence</h4>
    <p>{evidence.count} dated postings · {evidence.employers} employers · {evidence.sources} sources · {evidence.segment.days}-day window through {evidence.segment.asOf} · {evidence.coverage} coverage</p>
    <p>{evidence.mappedPostings}/{evidence.count} dated postings have recognized non-low-confidence skill mentions. {evidence.missingDates} undated records excluded; {evidence.unknownSkills} unmapped and {evidence.lowConfidenceMentions} low-confidence mentions. {evidence.limitations}</p>
    <p>Observed shares describe this dataset. A prior-window comparison is shown only when it has adequate coverage. Co-occurrence is descriptive and does not establish prerequisites.</p>
    {evidence.coverage==='suppressed'?<p>Choose a broader segment: fewer than 10 dated, skill-mapped postings or fewer than three represented employers.</p>:<>
      <div className="learning-table-scroll"><table><thead><tr><th>Skill</th><th>Demand</th><th>Required / preferred / alternative</th><th>Employers</th><th>Prior window</th></tr></thead><tbody>
        {evidence.skills.map(s=><tr key={s.skillId}><td>{skillTitle(s.skillId)}<details><summary>Source examples</summary>{s.examples.map(item=><p key={item.url}><a href={item.url} target="_blank" rel="noreferrer">{item.postedAt} · {item.kind}</a></p>)}</details></td><td>{s.demand}% ({s.postings})</td><td>{s.required} / {s.preferred} / {s.alternative}</td><td>{s.employerCount}</td><td>{s.previousDemand===null?'Insufficient':s.previousDemand+'%'}</td></tr>)}
      </tbody></table></div>
      <details><summary>Skill co-occurrence</summary>{evidence.cooccurrences.map(pair=><p key={pair.first+pair.second}>{skillTitle(pair.first)} + {skillTitle(pair.second)} · {pair.count} postings</p>)}</details>
    </>}
    {evidence.industry&&<IndustryIntelligence brief={evidence.industry}/>}
    <p className="learning-meta">Dataset <code className="break-all">{evidence.datasetId}</code> · {evidence.version}</p>
  </section>;
}
