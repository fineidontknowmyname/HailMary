import { createHash } from 'node:crypto';
import { ApiError } from '../middleware/errorHandler';
import { inputText } from './programmes';
import { isUuid } from './courseBuilder';
import { projectEvidence } from './connections';
export const communityPublishingActions=['create','share','invite','join','post'];
const invalid=():never=>{throw new ApiError(400,'VALIDATION_ERROR','Check the community action, identifiers, snapshot revision and reviewed content.');};
const id=(v:unknown)=>isUuid(v)?v as string:invalid();
const revision=(v:unknown)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0?v:invalid();
function choice(v:unknown,values:string[]){return typeof v==='string'&&values.includes(v)?v:invalid();}
export function communityPayload(action:string,b:Record<string,unknown>):Record<string,unknown>{
 if(action==='create'||action==='share'){
  if(!Array.isArray(b.artifacts)||b.artifacts.length>10)return invalid();
  const artifacts=projectEvidence({milestones:{scope:{done:false,note:''},implementation:{done:false,note:''},verification:{done:false,note:''},defense:{done:false,note:''}},artifacts:b.artifacts,decisions:'',testEvidence:'',defense:''}).artifacts;
  if(new Set(artifacts.map(a=>a.url)).size!==artifacts.length)return invalid();
  return {projectId:id(b.projectId),projectRevision:revision(b.projectRevision),question:inputText(b.question,3000,10).trim(),artifacts,...(action==='share'?{roomId:id(b.roomId),revision:revision(b.revision)}:{})};
 }
 if(action==='invite'){if(typeof b.code!=='string'||! /^[a-f0-9]{64}$/.test(b.code))return invalid();return {roomId:id(b.roomId),revision:revision(b.revision),inviteHash:createHash('sha256').update(b.code).digest('hex')};}
 if(action==='join'){if(typeof b.code!=='string'||! /^[a-f0-9]{64}$/.test(b.code))return invalid();return {roomId:id(b.roomId),inviteHash:createHash('sha256').update(b.code).digest('hex'),alias:inputText(b.alias,50,2).trim(),role:choice(b.role,['peer','collaborator','mentor'])};}
 if(action==='member')return {roomId:id(b.roomId),userId:id(b.userId),decision:choice(b.decision,['approve','decline','revoke'])};
 if(action==='post')return {roomId:id(b.roomId),revision:revision(b.revision),kind:choice(b.kind,['peer-feedback','collaboration-note','mentorship-note']),body:inputText(b.body,4000,10).trim()};
 if(action==='remove-note')return {roomId:id(b.roomId),noteId:id(b.noteId)};
 if(['close','erase'].includes(action))return {roomId:id(b.roomId),revision:revision(b.revision)};
 if(action==='leave')return {roomId:id(b.roomId)};
 if(action==='report')return {roomId:id(b.roomId),noteId:b.noteId===null?null:id(b.noteId),reason:choice(b.reason,['privacy','abuse','unsafe','other']),note:inputText(b.note,1000,10).trim()};
 if(action==='moderate')return {roomId:id(b.roomId),reportId:id(b.reportId),outcome:choice(b.outcome,['dismiss','hide-note','restrict-room']),note:inputText(b.note,1500,20).trim()};
 return invalid();
}
