import { Router } from 'express';
import { createHash } from 'node:crypto';
import type { AuthenticatedRequest } from '../types/express';
import type { Opportunity, ResumeVersion } from '@hailmary/types/src/candidate';
import type { MarketInsight, MarketSegment, ResearchDataset, ResearchPosting } from '@hailmary/types/src/cre';
import type { CareerLearningSnapshot, CareerLearningSource } from '@hailmary/types/src/careerLearning';
import { requireAuth } from '../middleware/auth';
import { ApiError, catchAsync } from '../middleware/errorHandler';
import { supabase } from '../lib/supabase';
import { evidenceRpc } from '../services/evidenceRpc';
import { isUuid, staffAccess } from '../learning/courseBuilder';
import { ownerCompetencies } from '../learning/ownerCompetencies';
import { skillCatalogue } from '../learning/skillCatalogue';
import { skillMentions } from '../learning/candidate';
import { publicHttps } from '../learning/opportunity';
import { researchDate, validateResearchImport } from '../learning/creImport';
import { AggregateCache, AggregateBusyError } from '../services/aggregateCache';
import { industryVersion } from '../learning/industry';
import { compareCareer, creVersion, marketInsight, recommendLearning, skillAlignment } from '../learning/cre';
import { careerRouteDetail, getCareerRoute, listCareerRoutes, opportunityFingerprint } from '../learning/careerLearning';

const router=Router();
const datasetFields='id,role,stage,status,validation_id,fingerprint,record_count,created_at,reviewed_at,manifest,preview';
const postingFields='id,employer_id,source_id,title,role,cohort,region,location,work_mode,experience,posted_at,collected_at,source_url,status_at_collection,skills,requirements';
const enabled=()=>process.env.CAREERLENS_CRE_ENABLED==='true';
const fail=(message:string,status=400):never=>{throw new ApiError(status,'CRE_REQUEST_INVALID',message);};
const id=(value:unknown)=>isUuid(value)?value:fail('Choose a valid record.');
const text=(value:unknown,max:number,min=0)=>{
  if(typeof value!=='string'||value.length>max||value.trim().length<min||value.includes('\0'))return fail('Check the text field.');
  return value.trim();
};
function segment(value:Record<string,unknown>):MarketSegment{
  const cohort=value?.cohort??'all',days=Number(value?.days??90);
  if(typeof cohort!=='string'||!['all','internship','entry','experienced','unknown'].includes(cohort)||![30,90,180,365].includes(days))return fail('Choose a supported cohort and time window.');
  return {cohort:cohort as MarketSegment['cohort'],days:days as MarketSegment['days'],region:text(value?.region??'',100).toLowerCase(),asOf:researchDate(value?.asOf??new Date().toISOString().slice(0,10),'analysis date')!};
}
async function dataset(value:unknown,published:boolean){
  let query=supabase.from('career_research_datasets').select(datasetFields).eq('id',id(value));
  if(published)query=query.eq('status','active').eq('stage','pilot');
  const {data,error}=await query.maybeSingle();if(error)throw error;
  if(!data)return fail('Research dataset unavailable.',404);
  return data as ResearchDataset;
}
async function postings(datasetId:string){
  const {data,error}=await supabase.from('career_research_postings').select(postingFields).eq('dataset_id',datasetId).order('id').limit(501);
  if(error)throw error;
  return (data??[]) as ResearchPosting[];
}
// Only immutable, shared market aggregates are cached. Personalized results are recomputed.
const marketCache=new AggregateCache<MarketInsight>();
async function market(d:ResearchDataset,s:MarketSegment){
  const key=JSON.stringify([creVersion,industryVersion,d.id,d.fingerprint,s]);
  try{return await marketCache.get(key,async()=>{
    const started=Date.now(), rows=await postings(d.id);
    if(rows.length!==d.record_count)return fail('Research dataset integrity check failed.',409);
    const computed=marketInsight(d,rows,s);
    console.info(JSON.stringify({event:'hailmary-market-aggregate',durationMs:Date.now()-started,records:rows.length,cache:marketCache.stats()}));
    return computed;
  });}catch(error){if(error instanceof AggregateBusyError)throw new ApiError(503,'MARKET_BUSY','Market analysis is busy. Retry shortly.');throw error;}
}
async function resume(owner:string,value:unknown):Promise<ResumeVersion|null>{
  if(value===null||value===undefined||value==='')return null;
  const {data,error}=await supabase.from('career_resume_versions').select('id,created_at,input,analysis').eq('user_id',owner).eq('id',id(value)).maybeSingle();
  if(error)throw error;
  if(!data)return fail('Resume version unavailable.',404);
  return data as ResumeVersion;
}
async function comparisonInput(b:Record<string,unknown>){
  let input:{title:string;company:string;sourceUrl:string;checkedAt:string|null;skills:string[];requirements:string[]};
  if(b?.sourceId){
    const sourceId=id(b.sourceId),externalId=text(b.externalId,150,1);
    const {data:source,error:sourceError}=await supabase.from('career_opportunity_sources').select('id,checked_at').eq('id',sourceId).eq('enabled',true).maybeSingle();
    if(sourceError)throw sourceError;if(!source?.checked_at)return fail('Opportunity source unavailable.',404);
    const {data,error}=await supabase.from('career_opportunities').select('title,company,url,skill_ids,requirements,checked_at').eq('source_id',sourceId).eq('external_id',externalId).eq('open',true).is('suppressed_at',null).maybeSingle();
    if(error)throw error;if(!data)return fail('Opportunity is no longer available in the index.',404);
    const row=data as Opportunity;
    input={title:row.title,company:row.company,sourceUrl:row.url,checkedAt:row.checked_at,skills:row.skill_ids,requirements:row.requirements};
  }else{
    const jd=text(b?.jd,12000,10),sourceUrl=text(b?.sourceUrl??'',2048);
    let url='';try{if(sourceUrl)url=publicHttps(sourceUrl);}catch{return fail('Use a public HTTPS source URL.');}
    input={title:text(b?.role,160,1),company:'Learner-supplied role',sourceUrl:url,checkedAt:null,skills:skillMentions(jd).map(s=>s.skillId),requirements:jd.split(/\r?\n/).map(line=>line.trim()).filter(Boolean).slice(0,40).map(line=>line.slice(0,500))};
  }
  return input;
}

router.use((_req,res,next)=>{res.set('Cache-Control','no-store');next();});
router.use(requireAuth);
router.get('/status',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  const {data,error}=await supabase.from('learning_review_staff').select('can_review,active').eq('user_id',req.user.id).maybeSingle();if(error)throw error;
  res.json({success:true,data:{enabled:enabled(),reviewer:Boolean(data?.active&&data.can_review)}});
}));
router.get('/resumes',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  const {data,error}=await supabase.from('career_resume_versions').select('id,created_at,input,analysis').eq('user_id',req.user.id).order('created_at',{ascending:false}).limit(20);
  if(error)throw error;
  res.json({success:true,data:(data??[]).map(r=>({id:r.id,created_at:r.created_at,role:r.input.targetRole,score:r.analysis.score}))});
}));
router.get('/datasets',catchAsync(async(_req,res)=>{
  if(!enabled())return res.json({success:true,data:[]});
  const {data,error}=await supabase.from('career_research_datasets').select(datasetFields).eq('status','active').eq('stage','pilot').order('role').limit(100);
  if(error)throw error;
  return res.json({success:true,data:data??[]});
}));
router.get('/market/:id',catchAsync(async(req,res)=>{
  if(!enabled())return fail('The CRE pilot is disabled.',404);
  res.json({success:true,data:await market(await dataset(req.params.id,true),segment(req.query))});
}));
router.post('/recommend',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  if(!enabled())return fail('The CRE pilot is disabled.',404);
  const b=req.body, hours=b?.hours, goal=b?.goal;
  if(typeof hours!=='number'||!Number.isFinite(hours)||hours<0.5||hours>160||!['general-engineering','data-analysis','backend-development'].includes(goal))return fail('Choose 0.5–160 available hours and a supported course goal.');
  const d=await dataset(b.datasetId,true);
  const [insight,owned,chosen,catalogue]=await Promise.all([market(d,segment(b.segment??{})),ownerCompetencies(req.user.id),resume(req.user.id,b.resumeId),skillCatalogue()]);
  res.json({success:true,data:recommendLearning(insight,owned,chosen,catalogue,hours,goal)});
}));
router.post('/match',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  const b=req.body, [owned,chosen]=await Promise.all([ownerCompetencies(req.user.id),resume(req.user.id,b?.resumeId)]);
  res.json({success:true,data:compareCareer(await comparisonInput(b),owned,chosen)});
}));
router.get('/routes',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  res.json({success:true,data:await listCareerRoutes(req.user.id,req.query.archived==='true')});
}));
router.post('/routes',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  const b=req.body, chosen=b?.skillIds, goalType=b?.goalType, source=b?.source;
  if(b?.consent!==true||!Array.isArray(chosen)||chosen.length<1||chosen.length>8||chosen.some(v=>typeof v!=='string')||new Set(chosen).size!==chosen.length||
    !['general-engineering','backend-development','data-analysis'].includes(goalType)||!source)return fail('Select up to eight distinct source skills, a course goal and consent.');
  const request=id(b.requestId),owned=await ownerCompetencies(req.user.id);
  let title:string, snapshotSource:CareerLearningSource, aligned;
  if(source.kind==='market'){
    if(!enabled())return fail('The CRE pilot is disabled.',404);
    const d=await dataset(source.datasetId,true),s=segment(source.segment??{}),insight=await market(d,s);
    if(insight.coverage==='suppressed')return fail('This market segment has insufficient observed evidence.',409);
    title=d.role.replace(/-/g,' ');
    snapshotSource={kind:'market',datasetId:d.id,datasetFingerprint:d.fingerprint,segment:s,count:insight.count,algorithmVersion:creVersion};
    aligned=insight.skills.map(skill=>({skillId:skill.skillId,requirement:skill.required>0?'Required wording in sampled postings':'Mentioned in sampled postings'}));
  }else if(source.kind==='opportunity'||source.kind==='manual'){
    if(source.kind==='opportunity'&&!source.sourceId||source.kind==='manual'&&source.sourceId)return fail('Choose the correct career source.');
    const input=await comparisonInput(source),match=compareCareer(input,owned,null);
    title=input.title;
    snapshotSource=source.kind==='opportunity'?{kind:'opportunity',sourceId:id(source.sourceId),externalId:text(source.externalId,150,1),observedAt:input.checkedAt!,sourceFingerprint:opportunityFingerprint(input),url:input.sourceUrl}
      :{kind:'manual',sourceFingerprint:createHash('sha256').update(JSON.stringify([input.title,input.sourceUrl,text(source.jd,12000,10)])).digest('hex'),url:input.sourceUrl};
    aligned=match.skills;
  }else return fail('Choose a market, opportunity or manual role source.');
  const targets=chosen.map(skillId=>{
    const row=aligned.find(s=>s.skillId===skillId);
    if(!row)return fail('A selected skill is no longer present in the source. Compare again.',409);
    return {skillId,requirement:row.requirement,baseline:skillAlignment(skillId,row.requirement,owned,null).evidence};
  });
  const snapshot:CareerLearningSnapshot={title,source:snapshotSource,goalType,targets,capturedAt:new Date().toISOString(),baselineUnavailable:owned.unavailable};
  const fingerprint=createHash('sha256').update(JSON.stringify([snapshotSource.kind==='opportunity'?{...snapshotSource,observedAt:null}:snapshotSource,goalType,chosen])).digest('hex');
  const saved=await evidenceRpc('save_career_learning_route',{p_user:req.user.id,p_request:request,p_fingerprint:fingerprint,p_snapshot:snapshot});
  res.json({success:true,data:{id:saved}});
}));
router.get('/routes/:id',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  res.json({success:true,data:await careerRouteDetail(req.user.id,await getCareerRoute(req.user.id,id(req.params.id)))});
}));
router.post('/routes/:id/status',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  if(!['active','archived'].includes(req.body?.status))return fail('Choose active or archived.');
  const status=await evidenceRpc('set_career_learning_route_status',{p_user:req.user.id,p_route:id(req.params.id),p_status:req.body.status});
  res.json({success:true,data:{status}});
}));
router.use('/review',catchAsync<AuthenticatedRequest>(async(req,_res,next)=>{await staffAccess(req.user.id,true);next();}));
router.get('/review/datasets',catchAsync(async(_req,res)=>{
  const {data,error}=await supabase.from('career_research_datasets').select(datasetFields+',review_note,review_metrics').order('created_at',{ascending:false}).limit(100);
  if(error)throw error;res.json({success:true,data:data??[]});
}));
router.get('/review/datasets/:id',catchAsync(async(req,res)=>{
  const d=await dataset(req.params.id,false),offset=Number(req.query.offset??0);
  if(!Number.isSafeInteger(offset)||offset<0||offset>=d.record_count)return fail('Invalid record offset.');
  const [rows,employers,sources,details,insight,history]=await Promise.all([
    supabase.from('career_research_postings').select(postingFields).eq('dataset_id',d.id).order('id').range(offset,Math.min(offset+19,d.record_count-1)),
    supabase.from('career_research_employers').select('id,name').eq('dataset_id',d.id).limit(500),
    supabase.from('career_research_sources').select('id,url,method,permission_evidence,verified_at').eq('dataset_id',d.id).limit(500),
    supabase.from('career_research_datasets').select('report,review_note').eq('id',d.id).single(),market(d,segment(req.query)),
    supabase.from('career_research_reviews').select('id,action,note,metrics,reviewed_at').eq('dataset_id',d.id).order('reviewed_at',{ascending:false}).limit(100),
  ]);
  for(const result of [rows,employers,sources,details,history])if(result.error)throw result.error;
  res.json({success:true,data:{dataset:d,items:rows.data??[],employers:employers.data??[],sources:sources.data??[],history:history.data??[],report:details.data?.report,reviewNote:details.data?.review_note,insight,next:offset+20<d.record_count?offset+20:null}});
}));
router.post('/review/import/preview',catchAsync(async(req,res)=>{
  const {bundle,preview}=validateResearchImport(req.body);
  if(bundle.manifest.stage==='pilot'){
    const parent=await dataset(bundle.manifest.validationId,false);
    if(parent.status!=='accepted'||parent.stage!=='validation'||parent.role!==bundle.manifest.role)return fail('Accept the matching 100-record validation dataset first.',409);
  }
  res.json({success:true,data:preview});
}));
router.post('/review/import',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  if(req.body?.attested!==true)return fail('Confirm that the source evidence and storage permissions were inspected.');
  const {bundle,preview}=validateResearchImport(req.body);
  if(req.body.fingerprint!==preview.fingerprint)return fail('The research files changed. Preview again.',409);
  const saved=await evidenceRpc('import_career_research',{p_actor:req.user.id,p_fingerprint:preview.fingerprint,p_bundle:bundle,p_preview:preview});
  res.json({success:true,data:{id:saved}});
}));
router.post('/review/datasets/:id',catchAsync<AuthenticatedRequest>(async(req,res)=>{
  if(req.body?.attested!==true)return fail('Confirm actual cross-check, provenance and quality review.');
  const action=text(req.body.action,30,1);
  if(!['accept-validation','activate-pilot','retire'].includes(action))return fail('Invalid gate action.');
  let metrics=null;
  if(action!=='retire'){
    const fields=['checkedRecords','correctRecords','missedSkillMentions','falseSkillMentions'] as const;
    if(fields.some(key=>!Number.isInteger(req.body.metrics?.[key])||req.body.metrics[key]<0||req.body.metrics[key]>15000))return fail('Record actual audit sample counts.');
    metrics=Object.fromEntries(fields.map(key=>[key,req.body.metrics[key]]));
  }
  const status=await evidenceRpc('review_career_research',{p_actor:req.user.id,p_dataset:id(req.params.id),p_action:action,p_note:text(req.body.note,2000,20),p_metrics:metrics});
  res.json({success:true,data:{status}});
}));
export default router;
