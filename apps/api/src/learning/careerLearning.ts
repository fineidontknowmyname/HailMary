import type { CareerLearningDetail, CareerLearningDraft, CareerLearningRoute, CareerLearningSnapshot, CareerRouteCoverage } from '@hailmary/types/src/careerLearning';
import type { LearnerCompetencies } from '@hailmary/types/src/competencies';
import type { CoursePlan, ReviewedModule, SkillCourseCatalogue } from '@hailmary/types/src/courseBuilder';
import { findSkill } from '@hailmary/types/competencies.cjs';
import { createHash } from 'node:crypto';
import { evidenceSkillsForModules, recommendedSkillModules } from '@hailmary/types/skillCourseRoute.cjs';
import { skillAlignment } from './cre';
import { skillCatalogue } from './skillCatalogue';
import { ownerCompetencies } from './ownerCompetencies';
import { supabase } from '../lib/supabase';
import { ApiError } from '../middleware/errorHandler';

export type StoredCareerRoute = Pick<CareerLearningRoute,'id'|'status'|'created_at'|'snapshot'> & {user_id:string};
type SourceState=CareerLearningDraft['sourceState'];
const fields='id,user_id,status,created_at,snapshot';
export const opportunityFingerprint=(input:{title:string;company:string;sourceUrl:string;skills:string[];requirements:string[]})=>
  createHash('sha256').update(JSON.stringify([input.title,input.company,input.sourceUrl,[...input.skills].sort(),input.requirements])).digest('hex');

export function careerRouteProgress(route:StoredCareerRoute, evidence:LearnerCompetencies, plan:CoursePlan|null):CareerLearningRoute {
  const linked={items:evidence.items.filter(row=>row.enrollmentId===plan?.enrollment_id),unavailable:evidence.unavailable};
  const progress=route.snapshot.targets.map(target=>{
    const current=skillAlignment(target.skillId,target.requirement,evidence,null);
    const direct=skillAlignment(target.skillId,target.requirement,linked,null);
    return {...target,current:current.evidence,linked:direct.evidence,
      links:current.evidenceLinks.map(link=>({...link,status:evidence.items.find(item=>item.skillId===target.skillId&&item.href===link.href)?.status??'unknown'}))};
  });
  return {id:route.id,status:route.status,created_at:route.created_at,snapshot:route.snapshot,progress,
    unavailableEvidence:evidence.unavailable,plan:plan?{id:plan.id,revision:plan.revision,enrollment_id:plan.enrollment_id,paused:plan.config.paused}:null};
}

// A draft is only a suggested configuration. The existing Course Maker validates its actual manifest and workload.
export function careerCourseDraft(snapshot:CareerLearningSnapshot,evidence:LearnerCompetencies,catalogue:SkillCourseCatalogue,sourceState:SourceState,plan:CoursePlan|null=null):CareerLearningDraft {
  const selected=new Map<string,typeof catalogue.modules[number]>();
  const coverage:CareerRouteCoverage[]=[],visited=new Set<string>();
  const targetIds=new Set(snapshot.targets.map(t=>t.skillId));
  const visit=(id:string)=>{
    if(visited.has(id))return;visited.add(id);
    const skill=findSkill(id);if(!skill)return;
    const status=skillAlignment(id,'',evidence,null).evidence;
    if(status!=='supported')for(const required of skill.prerequisites??[])visit(required);
    const route=status==='supported'?undefined:recommendedSkillModules(catalogue,id,snapshot.goalType,true);
    const compatible=route?.goalType===snapshot.goalType;
    let routeStatus:CareerRouteCoverage['routeStatus']=status==='supported'?'supported':!route?'missing':!compatible?'incompatible':route.evidenceCapable?'evidence-capable':'practice-only';
    if(route&&compatible){
      const count=new Set([...selected.keys(),...route.ordered.map(a=>a.id)]).size;
      if(count>20)routeStatus='missing';
      else for(const asset of route.ordered)selected.set(asset.id,asset);
    }
    coverage.push({skillId:id,prerequisite:!targetIds.has(id),evidence:status,routeStatus,modules:compatible&&routeStatus!=='missing'&&route?route.ordered.map(a=>({id:a.id,title:a.payload.title,revision:a.revision})):[]});
  };
  snapshot.targets.forEach(target=>visit(target.skillId));
  const modules=[...selected.values()];
  const complete=new Set(evidenceSkillsForModules(modules));
  for(const row of coverage)if(row.routeStatus==='practice-only'&&complete.has(row.skillId))row.routeStatus='evidence-capable';
  const requiredTools=[...new Set(modules.flatMap(a=>(a.payload as ReviewedModule).tools))];
  // Available tools require learner confirmation. Non-browser requirements stay visible as preview blockers.
  const config=plan?.config??{goal:'Prepare for '+snapshot.title,goalType:snapshot.goalType,experience:'unsure' as const,hoursPerWeek:4,targetWeeks:8,
    familiarity:[],tools:requiredTools.includes('browser')||!requiredTools.length?['browser']:[],moduleIds:modules.map(a=>a.id),sectionIds:[],diagnostic:true,paused:false};
  return {config,recommendedModuleIds:modules.map(a=>a.id),coverage,sourceState};
}

export async function getCareerRoute(owner:string,id:string):Promise<StoredCareerRoute> {
  const {data,error}=await supabase.from('career_learning_routes').select(fields).eq('user_id',owner).eq('id',id).maybeSingle();
  if(error)throw error;if(!data)throw new ApiError(404,'NOT_FOUND','Career learning goal unavailable.');
  return data as StoredCareerRoute;
}
async function ownerPlans(owner:string,ids:string[]):Promise<CoursePlan[]>{
  if(!ids.length)return [];
  const {data,error}=await supabase.from('learning_course_plans').select('*').eq('user_id',owner).in('id',ids);
  if(error)throw error;return (data??[]) as CoursePlan[];
}

export async function listCareerRoutes(owner:string,archived:boolean):Promise<CareerLearningRoute[]> {
  const {data,error}=await supabase.from('career_learning_routes').select(fields).eq('user_id',owner).eq('status',archived?'archived':'active').order('created_at',{ascending:false}).limit(30);
  if(error)throw error;
  const rows=(data??[]) as StoredCareerRoute[];
  if(!rows.length)return [];
  const [evidence,plans]=await Promise.all([ownerCompetencies(owner),ownerPlans(owner,rows.map(r=>r.id))]);
  return rows.map(r=>careerRouteProgress(r,evidence,plans.find(plan=>plan.id===r.id)??null));
}

export async function careerSourceState(snapshot:CareerLearningSnapshot):Promise<SourceState>{
  const source=snapshot.source;
  if(source.kind==='manual')return 'captured';
  if(source.kind==='market'){
    const {data,error}=await supabase.from('career_research_datasets').select('status,fingerprint').eq('id',source.datasetId).maybeSingle();
    if(error)throw error;
    if(!data||data.status!=='active'||process.env.CAREERLENS_CRE_ENABLED!=='true')return 'historical';
    return data.fingerprint===source.datasetFingerprint?'current':'changed';
  }
  const [board,posting]=await Promise.all([
    supabase.from('career_opportunity_sources').select('enabled').eq('id',source.sourceId).maybeSingle(),
    supabase.from('career_opportunities').select('title,company,url,skill_ids,requirements,checked_at,open,suppressed_at').eq('source_id',source.sourceId).eq('external_id',source.externalId).maybeSingle(),
  ]);
  if(board.error)throw board.error;if(posting.error)throw posting.error;
  if(!board.data?.enabled||!posting.data?.open||posting.data.suppressed_at)return 'unavailable';
  const current=posting.data;
  if(opportunityFingerprint({title:current.title,company:current.company,sourceUrl:current.url,skills:current.skill_ids,requirements:current.requirements})!==source.sourceFingerprint)return 'changed';
  return Date.now()-Date.parse(current.checked_at)>24*3600000?'historical':'current';
}

export async function careerRouteDetail(owner:string,route:StoredCareerRoute):Promise<CareerLearningDetail> {
  const [evidence,plans,catalogue,sourceState]=await Promise.all([ownerCompetencies(owner),ownerPlans(owner,[route.id]),skillCatalogue(),careerSourceState(route.snapshot)]);
  const plan=plans[0]??null;
  return {...careerRouteProgress(route,evidence,plan),draft:careerCourseDraft(route.snapshot,evidence,catalogue,sourceState,plan)};
}
