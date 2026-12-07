import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import type { ProgrammeWorkspace, ProgrammeSummary } from '../lib/programmes';

export function RevisionPreferences({enrollments}:{enrollments:ProgrammeSummary[]}){
  const [id,setId]=useState(''),[record,setRecord]=useState<ProgrammeWorkspace|null>(null),[intervals,setIntervals]=useState('1,3,7,14,30'),[minutes,setMinutes]=useState(30),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const request=useRef<{body:string;id:string}|null>(null);
  useEffect(()=>{let alive=true;setRecord(null);setError('');if(id)void api.get<ProgrammeWorkspace>('/api/programmes/'+id).then(r=>{if(alive){setRecord(r);setIntervals((r.enrollment.state.revisionPreferences?.intervals??[1,3,7,14,30]).join(','));setMinutes(r.enrollment.state.revisionPreferences?.dailyMinutes??30);}}).catch(e=>{if(alive)setError(e.message);});return()=>{alive=false;};},[id]);
  const save=async()=>{if(!record)return;setBusy(true);setMessage('');setError('');try{
    const payload={intervals:intervals.split(',').map(v=>Number(v.trim())),dailyMinutes:minutes},body=JSON.stringify([id,record.enrollment.revision,payload]);
    if(request.current?.body!==body)request.current={body,id:crypto.randomUUID()};
    const r=await api.post<ProgrammeWorkspace>(`/api/programmes/${id}/actions`,{revision:record.enrollment.revision,requestId:request.current.id,action:'revision-preferences',payload});
    setRecord({...record,enrollment:r.enrollment});request.current=null;setMessage('Future review intervals and budget saved. Existing review dates are unchanged.');window.dispatchEvent(new Event('learning-changed'));
  }catch(e){setError(e instanceof Error?e.message:'Settings could not be saved.');}finally{setBusy(false);}};
  return <section className="learning-panel"><h2>Revision preferences</h2><p>These settings apply per enrolled course. Existing review dates and attempt history remain intact. Unused daily budget does not create extra overdue obligations.</p><label htmlFor="revision-course">Course</label><select id="revision-course" disabled={busy} value={id} onChange={e=>{setMessage('');setId(e.target.value);}}><option value="">Choose an active course</option>{enrollments.filter(e=>!e.archived).map(e=><option key={e.enrollmentId} value={e.enrollmentId}>{e.title}</option>)}</select>
    {record&&<fieldset disabled={busy}><label htmlFor="revision-intervals">Future intervals in days (increasing, comma separated)</label><input id="revision-intervals" value={intervals} onChange={e=>setIntervals(e.target.value)}/><label htmlFor="revision-budget">Daily review budget in minutes</label><input id="revision-budget" type="number" min={15} max={120} step={15} value={minutes} onChange={e=>setMinutes(Number(e.target.value))}/><button onClick={()=>void save()}>Save revision preferences</button></fieldset>}{message&&<p role="status">{message}</p>}{error&&<p role="alert">{error} Choose the course again to reload saved settings; your input remains until then.</p>}
  </section>;
}
