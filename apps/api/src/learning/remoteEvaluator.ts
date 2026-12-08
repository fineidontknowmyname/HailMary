import { randomUUID } from 'node:crypto';
import type { Fixture, QueryResult } from '@hailmary/types/src/learning';
export interface EvaluationIdentity { ownerId:string;enrollmentId:string;taskId:string;taskVersion:string;requestId:string }
let inFlight=0;
export async function remoteEvaluate(query:string,reference:string,fixtures:Fixture[],identity:EvaluationIdentity):Promise<QueryResult>{
  const unavailable={ok:false,error:'Isolated evaluator unavailable. Your attempt is saved without correctness credit.'};
  if(process.env.LEARNING_REMOTE_CHECKER_ENABLED!=='true')return unavailable;
  let url:URL;
  try{url=new URL(process.env.LEARNING_EVALUATOR_URL??'');}catch{return unavailable;}
  const token=process.env.LEARNING_EVALUATOR_TOKEN;
  if(!token||token.length<32||url.username||url.password||url.search||url.hash||url.protocol!=='https:'&&!(process.env.NODE_ENV==='development'&&url.protocol==='http:'&&['127.0.0.1','[::1]'].includes(url.hostname)))return unavailable;
  if(inFlight>=2)return {ok:false,error:'Isolated evaluator busy. Your attempt is saved; retry later.'};
  const jobId=randomUUID();inFlight++;
  try{
    const response=await fetch(url,{method:'POST',headers:{authorization:`Bearer ${token}`,'content-type':'application/json'},body:JSON.stringify({jobId,...identity,query,reference,fixtures}),redirect:'error',signal:AbortSignal.timeout(10000)});
    if(!response.ok||!response.body)return unavailable;
    const reader=response.body.getReader();let raw='';let bytes=0;
    try{while(true){const part=await reader.read();if(part.done)break;bytes+=part.value.byteLength;if(bytes>128000){await reader.cancel();return unavailable;}raw+=new TextDecoder().decode(part.value);}}finally{reader.releaseLock();}
    const result=JSON.parse(raw);
    if(result.jobId!==jobId||result.ownerId!==identity.ownerId||result.enrollmentId!==identity.enrollmentId||result.taskId!==identity.taskId||result.taskVersion!==identity.taskVersion||result.requestId!==identity.requestId)return unavailable;
    if(result.ok!==true)return {ok:false,error:'The isolated checker could not assess this query. Use the task rubric and retry; no correctness awarded.'};
    if(!Array.isArray(result.checks)||result.checks.length!==fixtures.length||!result.checks.length||result.checks.some((c:{passed?:unknown})=>!c||typeof c.passed!=='boolean')||typeof result.passed!=='boolean'||result.passed!==result.checks.every((c:{passed:boolean})=>c.passed))return unavailable;
    return {ok:true,passed:result.passed,evaluator:'Isolated SQL fixture worker'};
  }catch{return unavailable;}finally{inFlight--;}
}
