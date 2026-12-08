import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../auth/useAuth';
import { AuthGate } from '../components/ui/AuthGate';

export default function LegacyLearningArchive(){const {user}=useAuth();return user?<Archive key={user.id}/>:<AuthGate title="Original SQL archive" description="Sign in to view and export your preserved original SQL workspace."/>;}
function Archive(){
  const [record,setRecord]=useState<Record<string,unknown>|null>(null),[error,setError]=useState('');
  useEffect(()=>{let alive=true;api.get<Record<string,unknown>>('/api/learning/export').then(value=>{if(alive)setRecord(value);}).catch(e=>{if(alive)setError(e.message);});return()=>{alive=false;};},[]);
  return <section className="reference-panel mx-auto max-w-3xl p-6"><h1 className="text-3xl">Original SQL archive</h1><p>The original workspace is retained for recovery and export. Supported saved SQL work was copied into a version-pinned enrollment, including attempts and help exposure. Continue there so Path and Mission Log share the same evidence.</p><p>Unrecognized older versions remain in this archive for explicit reconciliation; their work is not silently upgraded or erased.</p><Link to="/learn">Open saved programmes</Link>{error&&<p role="alert">{error}</p>}{!record&&!error&&<p role="status">Loading archive…</p>}{record&&<><button className="reference-outline p-3 my-3" onClick={()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(record,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='hailmary-original-sql-records.json';a.click();URL.revokeObjectURL(url);}}>Download original records</button><details><summary>Inspect original evidence</summary><pre className="whitespace-pre-wrap break-words">{JSON.stringify(record,null,2)}</pre></details></>}</section>;
}
