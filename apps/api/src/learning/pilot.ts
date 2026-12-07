import { readFileSync } from 'node:fs';
import { ApiError } from '../middleware/errorHandler';
import { inputText } from './programmes';
export const pilotProtocol=JSON.parse(readFileSync(require.resolve('@hailmary/types/pilotProtocol.json'),'utf8')) as {id:string;tasks:{id:string;instruction:string}[];measurements:string[];followUps:{id:string;days:number}[]};
export function pilotReport(value:unknown){
  if(!value||typeof value!=='object'||Array.isArray(value))throw new ApiError(400,'VALIDATION_ERROR','Send your pilot report.');
  const v=value as Record<string,unknown>,minutes=v.minutes as Record<string,unknown>,outcomes=v.outcomes as Record<string,unknown>;
  const cleanMinutes:Record<string,number|null>={},cleanOutcomes:Record<string,boolean|null>={};
  for(const key of pilotProtocol.measurements){const n=minutes?.[key];if(n!==null&&(typeof n!=='number'||!Number.isInteger(n)||n<0||n>10000))throw new ApiError(400,'VALIDATION_ERROR','Record whole minutes from 0–10,000, or leave unknown time blank.');cleanMinutes[key]=n;}
  for(const {id} of pilotProtocol.tasks){const b=outcomes?.[id];if(b!==null&&typeof b!=='boolean')throw new ApiError(400,'VALIDATION_ERROR','Use yes, no or unknown for the declared workflow steps.');cleanOutcomes[id]=b;}
  return {minutes:cleanMinutes,outcomes:cleanOutcomes,notes:inputText(v.notes,4000),source:'learner-self-report',limits:'Self-report is not direct observation, correctness, retention or competency evidence.'};
}
export function pilotRubric(value:unknown){const v=value as Record<string,unknown>,clean:Record<string,number|null>={};for(const {id} of pilotProtocol.tasks){const n=v?.[id];if(n!==null&&(typeof n!=='number'||!Number.isInteger(n)||n<0||n>3))throw new ApiError(400,'VALIDATION_ERROR','Use the predeclared 0–3 rubric, or null for an unobserved step.');clean[id]=n;}return clean;}
