export interface CareerRequirement { id:string; text:string; programmeId:string; objectiveId:string }
export interface CareerApplication {
 id:string; company:string; role:string; url:string; provenance:'official'|'third-party'|'unknown';
 checkedAt:string; postedAt:string; deadline:string; status:'saved'|'applied'|'interview'|'offer'|'rejected'|'withdrawn';
 notes:string; nextAction:string; followUpAt?:string;
}
export interface CareerState { role:string; jd:string; sourceUrl:string; requirements:CareerRequirement[]; applications:CareerApplication[] }
export interface CareerWorkspace { revision:number; state:CareerState }
export interface CareerGap { id:string; text:string; status:'supported'|'review-pending'|'unknown'; why:string; href:string|null; enrollmentId?:string; version?:string }
export const emptyCareerState=():CareerState=>({role:'',jd:'',sourceUrl:'',requirements:[],applications:[]});
