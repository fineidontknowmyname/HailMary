import type { CompetencyEvidence, LearnerCompetencies } from '@hailmary/types/src/competencies';
import type { ReviewedModule, SkillCourseCatalogue } from '@hailmary/types/src/courseBuilder';
import type { ResumeVersion } from '@hailmary/types/src/candidate';
import type { CareerMatch, CreRecommendation, LearningAction, MarketInsight, MarketSegment, ResearchDataset, ResearchPosting, SkillAlignment, SkillDemand } from '@hailmary/types/src/cre';
import { findSkill } from '@hailmary/types/competencies.cjs';
import { recommendedSkillModules } from '@hailmary/types/skillCourseRoute.cjs';
import { skillMentions } from './candidate';
import { industryBrief } from './industry';

export const creVersion = 'cre-pilot-1.0.0';
const day = 86400000;
const percentage = (count: number, total: number) => total ? Math.round(count * 1000 / total) / 10 : 0;
const employerCount = (postings: ResearchPosting[]) => new Set(postings.map(posting=>posting.employer_id)).size;
const dateOffset = (date: string, days: number) => new Date(Date.parse(date+'T00:00:00Z') + days*day).toISOString().slice(0,10);
const covered = (postings: ResearchPosting[]) => postings.length >= 10 && employerCount(postings) >= 3;
const eligibleMentions = (p: ResearchPosting) => p.skills.filter(skill=>skill.skill_id && skill.confidence!=='low');

export function marketInsight(dataset: Pick<ResearchDataset,'id'|'role'|'manifest'>, postings: ResearchPosting[], segment: MarketSegment): MarketInsight {
  const matching = postings.filter(row=>(segment.cohort==='all'||row.cohort===segment.cohort)&&(!segment.region||row.region===segment.region)&&row.collected_at<=segment.asOf);
  const lower = dateOffset(segment.asOf,1-segment.days);
  const previousLower = dateOffset(lower,-segment.days);
  const selected = matching.filter(row=>row.posted_at && row.posted_at>=lower && row.posted_at<=segment.asOf);
  const previous = matching.filter(row=>row.posted_at && row.posted_at>=previousLower && row.posted_at<lower);
  const mapped = selected.filter(p=>eligibleMentions(p).length>0);
  const previousMapped=previous.filter(p=>eligibleMentions(p).length>0);
  const coverage = !covered(selected)||!covered(mapped) ? 'suppressed' : selected.length<50||employerCount(selected)<5||mapped.length<selected.length/2 ? 'limited' : 'pilot';
  const counts = new Map<string, { postings:Set<string>; required:Set<string>; preferred:Set<string>; alternative:Set<string>; unspecified:Set<string>; employers:Set<string> }>();
  const pairs = new Map<string,number>();
  for (const posting of selected) {
    const mentions = eligibleMentions(posting);
    const ids = [...new Set(mentions.map(s=>s.skill_id!))].sort();
    for (const m of mentions) {
      const key=m.skill_id!;
      if (!counts.has(key)) counts.set(key,{postings:new Set(),required:new Set(),preferred:new Set(),alternative:new Set(),unspecified:new Set(),employers:new Set()});
      const count=counts.get(key)!; count.postings.add(posting.id); count.employers.add(posting.employer_id); count[m.kind].add(posting.id);
    }
    for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
      const pair=ids[i]+'|'+ids[j]; pairs.set(pair,(pairs.get(pair)??0)+1);
    }
  }
  const skills: SkillDemand[] = coverage==='suppressed'?[]:[...counts].map(([skillId,row])=>({
    skillId,postings:row.postings.size,required:row.required.size,preferred:row.preferred.size,alternative:row.alternative.size,unspecified:row.unspecified.size,
    employerCount:row.employers.size,demand:percentage(row.postings.size,selected.length),
    previousDemand:covered(previous)&&covered(previousMapped)?percentage(previous.filter(p=>eligibleMentions(p).some(s=>s.skill_id===skillId)).length,previous.length):null,
    examples: selected.filter(p=>row.postings.has(p.id)).sort((a,b)=>b.posted_at!.localeCompare(a.posted_at!)||a.id.localeCompare(b.id))
      .filter((p,i,ordered)=>ordered.findIndex(other=>other.employer_id===p.employer_id)===i).slice(0,3)
      .map(p=>({url:p.source_url,postedAt:p.posted_at!,kind:eligibleMentions(p).find(s=>s.skill_id===skillId)!.kind})),
  })).sort((a,b)=>b.demand-a.demand||b.required-a.required||a.skillId.localeCompare(b.skillId));
  return {datasetId:dataset.id,role:dataset.role,segment,version:creVersion,count:selected.length,employers:employerCount(selected),sources:new Set(selected.map(p=>p.source_id)).size,
    previousCount:previous.length,missingDates:matching.filter(p=>!p.posted_at).length,unknownSkills:selected.reduce((n,p)=>n+p.skills.filter(s=>!s.skill_id).length,0),
    lowConfidenceMentions:selected.reduce((n,p)=>n+p.skills.filter(s=>s.confidence==='low').length,0),mappedPostings:mapped.length,coverage,skills,
    cooccurrences:coverage==='suppressed'?[]:[...pairs].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,10).map(([key,count])=>{const [first,second]=key.split('|');return {first,second,count};}),
    regions:[...new Set(postings.map(p=>p.region))].sort(),limitations:dataset.manifest.limitations,industry:industryBrief(selected,previous,segment,coverage)};
}

const evidenceOrder: Record<CompetencyEvidence['status'],number> = {supported:3,stale:2,'review-pending':1,unknown:0};
export function skillAlignment(skillId: string, requirement: string, evidence: LearnerCompetencies, resume: ResumeVersion | null): SkillAlignment {
  const matches=evidence.items.filter(row=>row.skillId===skillId).sort((a,b)=>evidenceOrder[b.status]-evidenceOrder[a.status]||a.href.localeCompare(b.href));
  return {skillId,requirement,resumeMention:Boolean(resume?.analysis.skills.some(s=>s.skillId===skillId)),evidence:matches[0]?.status??'unknown',
    evidenceLinks:matches.slice(0,5).map(row=>({title:row.objectiveTitle,href:row.href}))};
}

export function compareCareer(input: { title:string; company:string; sourceUrl:string; checkedAt:string|null; skills:string[]; requirements:string[] }, evidence:LearnerCompetencies, resume:ResumeVersion|null): CareerMatch {
  const requested=new Map(input.skills.filter(id=>findSkill(id)?.id===id).map(id=>[id,new Set<string>()]));
  const eligibilityNotes:string[]=[];
  for(const line of input.requirements) {
    const mentions=skillMentions(line);
    const kind=mentions.length>1&&/\b(?:or|either)\b/i.test(line)?'Possible alternative':/\b(preferred|nice to have|desirable)\b/i.test(line)?'Preferred wording':/\b(required|must|mandatory|essential)\b/i.test(line)?'Required wording':'Unspecified wording';
    for(const {skillId} of mentions){if(!requested.has(skillId))requested.set(skillId,new Set());requested.get(skillId)!.add(kind);}
    if(/\b(degree|bachelor|master|years? of experience|work authori[sz]ation|eligibility|eligible|graduate|graduation|certification)\b/i.test(line))eligibilityNotes.push(line);
  }
  return {title:input.title,company:input.company,sourceUrl:input.sourceUrl,checkedAt:input.checkedAt,resumeQuality:resume?.analysis.score??null,
    skills:[...requested].sort(([a],[b])=>a.localeCompare(b)).map(([id,labels])=>skillAlignment(id,[...labels].sort().join('; ')||'Mentioned in source',evidence,resume)),
    requirementNotes:input.requirements,eligibilityNotes,unavailableEvidence:evidence.unavailable};
}

export function recommendLearning(market:MarketInsight,evidence:LearnerCompetencies,resume:ResumeVersion|null,catalogue:SkillCourseCatalogue,hours:number,goal:string):CreRecommendation {
  const alignment=market.skills.map(s=>skillAlignment(s.skillId,s.required>0?'Required wording in sampled postings':'Mentioned in sampled postings',evidence,resume));
  // Demand and mandatory wording reflect market observations. Unknown ability is an assessment task, never a numeric deficit.
  const ranked=market.skills.filter(s=>alignment.find(a=>a.skillId===s.skillId)?.evidence!=='supported')
    .sort((a,b)=>b.required-a.required||b.demand-a.demand||b.employerCount-a.employerCount||a.skillId.localeCompare(b.skillId)).slice(0,8);
  const actions:LearningAction[]=[],visited=new Set<string>(),active=new Set<string>(),countedModules=new Set<string>(),countedSections=new Set<string>();
  let remaining=hours,uncertainBudget=false;
  const visit=(skillId:string, prerequisite:boolean)=>{
    if(visited.has(skillId)||active.has(skillId))return;
    const row=skillAlignment(skillId,'',evidence,resume);
    if(row.evidence==='supported'){visited.add(skillId);return;}
    const skill=findSkill(skillId);if(!skill)return;
    active.add(skillId);
    for(const prior of skill.prerequisites??[])visit(prior,true);
    active.delete(skillId);visited.add(skillId);
    const demand=market.skills.find(s=>s.skillId===skillId);
    const route=recommendedSkillModules(catalogue,skillId,goal,true);
    let estimatedHours:[number,number]|null=null;
    if(route){
      const total:[number,number]=[0,0];
      let missingEffort=false;
      for(const asset of route.ordered) {
        const module=asset.payload as ReviewedModule;
        if(!countedModules.has(asset.id)){countedModules.add(asset.id);for(const range of Object.values(module.effort)){total[0]+=range[0];total[1]+=range[1];}}
        for(const id of module.requiredSections){
          if(countedSections.has(id))continue;
          countedSections.add(id);
          const section=catalogue.providers.find(p=>p.id===id)?.payload;
          if(section&&'studyHours'in section&&section.studyHours){total[0]+=section.studyHours[0];total[1]+=section.studyHours[1];}
          else missingEffort=true;
        }
      }
      estimatedHours=missingEffort?null:total;
    }
    const withinBudget=estimatedHours&&!uncertainBudget?estimatedHours[1]<=remaining:null;
    if(estimatedHours)remaining=Math.max(0,remaining-estimatedHours[1]);else uncertainBudget=true;
    actions.push({skillId,reason:prerequisite?'prerequisite':demand?.required?'required-demand':'observed-demand',demand:demand?.demand??null,
      evidence:row.evidence,action:row.evidence==='stale'?'reassess':row.evidence==='review-pending'?'practice':'assess',
      evidenceLinks:row.evidenceLinks,modules:route?.ordered.map(a=>({id:a.id,title:a.payload.title,revision:a.revision}))??[],estimatedHours,withinBudget,
      courseHref:'/learn/build?skill='+encodeURIComponent(skillId)});
  };
  for(const row of ranked)visit(row.skillId,false);
  return {market,resumeQuality:resume?.analysis.score??null,alignment,actions,availableHours:hours,unavailableEvidence:evidence.unavailable,algorithmVersion:creVersion};
}
