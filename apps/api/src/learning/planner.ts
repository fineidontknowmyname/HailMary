import type { CatalogueCourse, PlannerState } from '@hailmary/types/src/learningPlanner';
import { readFileSync } from 'node:fs';
const courseCatalogue = JSON.parse(readFileSync(require.resolve('@hailmary/types/course-catalogue.json'),'utf8')) as CatalogueCourse[];
import { ApiError } from '../middleware/errorHandler';
import { skills } from '@hailmary/types/competencies.cjs';
import { isUuid } from './courseBuilder';

export function validatePlanner(value: unknown): PlannerState {
  const fail = (message:string):never => {throw new ApiError(400,'VALIDATION_ERROR',message);};
  if(!value||typeof value!=='object'||Array.isArray(value))return fail('Send your wishlist and study blocks.');
  const s=value as PlannerState;
  if(!Array.isArray(s.wishlist)||s.wishlist.length>100||s.wishlist.some(id=>!courseCatalogue.some(c=>c.id===id))||new Set(s.wishlist).size!==s.wishlist.length)return fail('Use unique courses from the catalogue.');
  if(s.skillWishlist!==undefined&&(!Array.isArray(s.skillWishlist)||s.skillWishlist.length>100||new Set(s.skillWishlist).size!==s.skillWishlist.length||s.skillWishlist.some(id=>!skills.some(skill=>skill.id===id))))return fail('Choose unique skills from the skill registry.');
  if(!Number.isInteger(s.weeklyMinutes)||s.weeklyMinutes<30||s.weeklyMinutes>2400)return fail('Choose a weekly budget from 30 to 2400 minutes.');
  if(s.dailyReviewMinutes!==undefined&&(!Number.isInteger(s.dailyReviewMinutes)||s.dailyReviewMinutes<15||s.dailyReviewMinutes>120))return fail('Choose a daily review budget from 15 to 120 minutes.');
  if(!Array.isArray(s.blocks)||s.blocks.length>200)return fail('Keep at most 200 study blocks; remove old blocks explicitly when needed.');
  const blocks=s.blocks.map(b=>{
    if(!b||!isUuid(b.id)||(b.kind==='application'?(!isUuid(b.applicationId)||b.enrollmentId!==''):(!isUuid(b.enrollmentId)||b.applicationId!==undefined))||typeof b.title!=='string'||!b.title.trim()||b.title.length>160||!['study','review','practice','application'].includes(b.kind)||!['scheduled','cancelled'].includes(b.status)||!Number.isInteger(b.minutes)||b.minutes<15||b.minutes>240||typeof b.startsAt!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(b.startsAt)||!Number.isFinite(Date.parse(b.startsAt)))return fail('Use a valid enrollment, UTC start time and a 15–240 minute study block.');
    if(new Date(b.startsAt).toISOString()!==b.startsAt)return fail('Use an actual calendar date and UTC start time.');
    return {id:b.id,enrollmentId:b.enrollmentId,...(b.kind==='application'?{applicationId:b.applicationId}:{}),title:b.title.trim(),startsAt:b.startsAt,minutes:b.minutes,kind:b.kind,status:b.status};
  });
  if(new Set(blocks.map(b=>b.id)).size!==blocks.length)return fail('Study block identifiers must be unique.');
  const active=blocks.filter(b=>b.status==='scheduled').sort((a,b)=>Date.parse(a.startsAt)-Date.parse(b.startsAt));
  for(let i=1;i<active.length;i++)if(Date.parse(active[i].startsAt)<Date.parse(active[i-1].startsAt)+active[i-1].minutes*60000)return fail('Study blocks overlap. Move or cancel one before saving.');
  return {wishlist:[...s.wishlist],...(s.skillWishlist===undefined?{}:{skillWishlist:[...s.skillWishlist]}),blocks,weeklyMinutes:s.weeklyMinutes,...(s.dailyReviewMinutes===undefined?{}:{dailyReviewMinutes:s.dailyReviewMinutes})};
}
