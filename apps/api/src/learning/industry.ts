import type { IndustryBrief, IndustryBreakdown, IndustryTrend, MarketSegment, ResearchPosting } from '@hailmary/types/src/cre';

export const industryVersion='industry-observed-1.0.0';
const day=86400000;
const pct=(count:number,total:number)=>total?Math.round(count*1000/total)/10:0;
const offset=(date:string,days:number)=>new Date(Date.parse(date+'T00:00:00Z')+days*day).toISOString().slice(0,10);
const employers=(rows:ResearchPosting[])=>new Set(rows.map(row=>row.employer_id)).size;
const mentions=(row:ResearchPosting)=>new Set(row.skills.filter(s=>s.skill_id&&s.confidence!=='low').map(s=>s.skill_id!));
const sufficient=(rows:ResearchPosting[])=>{if(rows.length<50||employers(rows)<5)return false;const mapped=rows.filter(row=>mentions(row).size>0);return mapped.length>=rows.length/2&&employers(mapped)>=3;};
function breakdown(rows:ResearchPosting[], label:(row:ResearchPosting)=>string): {groups:IndustryBreakdown[];withheld:number} {
  const by=new Map<string,ResearchPosting[]>();
  for(const row of rows){const key=label(row);const group=by.get(key)??[];group.push(row);by.set(key,group);}
  const groups:IndustryBreakdown[]=[];let withheld=0;
  for(const [key,group] of by){if(group.length<10||employers(group)<3){withheld++;continue;}groups.push({label:key,postings:group.length,share:pct(group.length,rows.length)});}
  return {groups:groups.sort((a,b)=>b.postings-a.postings||a.label.localeCompare(b.label)),withheld};
}
function countSkills(rows:ResearchPosting[]){
  const counts=new Map<string,{postings:number;employers:Set<string>}>();
  for(const row of rows)for(const skill of mentions(row)){const value=counts.get(skill)??{postings:0,employers:new Set<string>()};value.postings++;value.employers.add(row.employer_id);counts.set(skill,value);}
  return counts;
}
// Only descriptive statistics on a reviewed historical sample. No generative AI, forecasts or inferred employer identities.
export function industryBrief(current:ResearchPosting[],previous:ResearchPosting[],segment:MarketSegment,coverage:'suppressed'|'limited'|'pilot'):IndustryBrief{
  const from=offset(segment.asOf,1-segment.days),priorFrom=offset(from,-segment.days),priorThrough=offset(from,-1);
  const comparable=coverage==='pilot'&&sufficient(current)&&sufficient(previous);
  const trends:IndustryTrend[]=[];
  if(comparable){
    const now=countSkills(current),before=countSkills(previous);
    for(const skillId of new Set([...now.keys(),...before.keys()])){
      const a=now.get(skillId),b=before.get(skillId);
      if(Math.max(a?.employers.size??0,b?.employers.size??0)<3)continue;
      const currentShare=pct(a?.postings??0,current.length),previousShare=pct(b?.postings??0,previous.length),changePoints=Math.round((currentShare-previousShare)*10)/10;
      trends.push({skillId,currentPostings:a?.postings??0,previousPostings:b?.postings??0,currentShare,previousShare,changePoints,direction:changePoints>=5?'higher':changePoints<=-5?'lower':'similar'});
    }
    trends.sort((a,b)=>Math.abs(b.changePoints)-Math.abs(a.changePoints)||a.skillId.localeCompare(b.skillId));
  }
  const workMode=(row:ResearchPosting)=>{const value=row.work_mode.trim().toLowerCase();return ['remote','hybrid','onsite','on-site','on site','in-office','office'].includes(value)?(['on-site','on site','in-office','office'].includes(value)?'onsite':value):'unknown';};
  const cohorts=coverage==='suppressed'?{groups:[],withheld:0}:breakdown(current,row=>row.cohort);
  const workplaces=coverage==='suppressed'?{groups:[],withheld:0}:breakdown(current,workMode);
  const employerCounts=new Map<string,number>();for(const row of current)employerCounts.set(row.employer_id,(employerCounts.get(row.employer_id)??0)+1);
  return {version:industryVersion,current:{from,through:segment.asOf,count:current.length,mappedShare:pct(current.filter(row=>mentions(row).size>0).length,current.length),employerConcentration:coverage==='suppressed'?null:pct(Math.max(0,...employerCounts.values()),current.length)},previous:{from:priorFrom,through:priorThrough,count:previous.length,sufficient:sufficient(previous)},comparable,trends,cohortMix:cohorts.groups,workplaceMix:workplaces.groups,withheldCohorts:cohorts.withheld,withheldWorkplaces:workplaces.withheld};
}
