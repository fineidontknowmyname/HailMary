import type { CourseAsset, CourseConfig, CoursePlan, CoursePreview, ProviderSection, ReviewedModule } from '@hailmary/types/src/courseBuilder';
import type { ProgrammeDefinition } from '@hailmary/types/src/programmes';
import { ApiError } from '../middleware/errorHandler';
import { supabase } from '../lib/supabase';
import { inputText } from './programmes';

export const isUuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const fail=(message:string):never=>{throw new ApiError(400,'COURSE_VALIDATION',message);};
export const EFFORT=['setup','instruction','practice','retries','assessment','project','revision'] as const;
export function strings(value:unknown,max=100):string[]{if(!Array.isArray(value)||value.length>max||value.some(v=>typeof v!=='string'||v.length>200)||new Set(value).size!==value.length)return fail('Use a list of unique text values.');return value as string[];}
export function courseConfig(body:Record<string,unknown>):CourseConfig{
  const hours=body.hoursPerWeek,weeks=body.targetWeeks;
  if(typeof hours!=='number'||hours<0.5||hours>40||!Number.isFinite(hours)||typeof weeks!=='number'||!Number.isInteger(weeks)||weeks<1||weeks>104)fail('Choose 0.5–40 weekly hours and 1–104 target weeks.');
  if(!['beginner','upgrader','unsure'].includes(String(body.experience))||!['general-engineering','data-analysis','backend-development'].includes(String(body.goalType)))fail('Choose a supported goal and experience route.');
  const moduleIds=strings(body.moduleIds,20),sectionIds=strings(body.sectionIds,20);if([...moduleIds,...sectionIds].some(id=>!isUuid(id)))fail('Select listed module/section identifiers.');
  return {goal:inputText(body.goal,1000,1),goalType:String(body.goalType),experience:body.experience as CourseConfig['experience'],hoursPerWeek:hours as number,targetWeeks:weeks as number,
    familiarity:strings(body.familiarity,40),tools:strings(body.tools,20),moduleIds,sectionIds,diagnostic:body.diagnostic===true,paused:body.paused===true};
}
export async function staffAccess(user:string,review=false){
  const {data,error}=await supabase.from('learning_review_staff').select('can_author,can_review,active').eq('user_id',user).maybeSingle();if(error)throw error;
  if(!data?.active||!(review?data.can_review:data.can_author||data.can_review))throw new ApiError(403,'REVIEW_ACCESS_REQUIRED','A server-provisioned author/reviewer role is required.');return data;
}
export async function assets():Promise<CourseAsset[]>{
  const [{data,error},{data:health,error:healthError}]=await Promise.all([supabase.from('learning_course_assets').select('*').order('created_at',{ascending:false}),supabase.from('learning_asset_health').select('*')]);
  if(error)throw error;if(healthError)throw healthError;
  const ids=[...new Set((data??[]).filter(a=>a.kind==='section').map(a=>a.payload.resourceId))];
  const {data:resources,error:resourceError}=ids.length?await supabase.from('resources').select('id,status,link').in('id',ids):{data:[],error:null};if(resourceError)throw resourceError;
  const healthById=new Map((health??[]).map(h=>[h.asset_id,h])),resourceById=new Map((resources??[]).map(r=>[r.id,r]));
  return (data??[]).map(a=>{const resource=resourceById.get(a.payload.resourceId);return {...a,health:healthById.get(a.id)??null,resourceAvailable:a.kind==='section'?Boolean(resource?.status==='approved'&&resource.link===a.payload.url):undefined};}) as CourseAsset[];
}
export async function sourceDefinition(programme:string,version:string):Promise<ProgrammeDefinition>{
  if(programme.startsWith('custom-'))fail('Private learner plans cannot become public source modules.');
  const {data,error}=await supabase.from('learning_programme_versions').select('manifest').eq('programme_id',programme).eq('version',version).maybeSingle();if(error)throw error;if(!data)fail('The source programme/version does not exist.');return data!.manifest as ProgrammeDefinition;
}
export function currentReview(a:CourseAsset){return a.status==='published'&&a.reviewer_id!==null&&a.reviewed_at!==null&&Date.parse(a.reviewed_at)>Date.now()-90*86400000;}
export function sourceUsable(a:CourseAsset){return currentReview(a)&&a.resourceAvailable===true&&a.health?.status==='reachable'&&Date.parse(a.health.checked_at)>Date.now()-30*86400000;}
export async function validateAsset(kind:string,value:unknown){
  if(!value||typeof value!=='object'||Array.isArray(value))fail('Enter an asset object.');const p=value as Record<string,unknown>;
  inputText(p.title,250,1);const source=await sourceDefinition(inputText(p.sourceProgrammeId,100,1),inputText(p.sourceVersion,100,1));
  if(kind==='programme'){
    if(source.lessons.some(l=>l.unitKind==='original'&&l.authoringStatus==='source-adapted'))fail('Expand and review every preserved source lesson before publishing the complete programme. Coverage counts alone do not establish teaching readiness.');
    if(source.lessons.some(l=>!l.teach?.length||!l.example?.answer||!l.guided?.reference)||source.tasks.some(t=>!t.reference||!source.rubrics.some(r=>r.id===t.rubricId)))fail('The complete programme needs actual teaching, examples, guided work, references and rubrics before publication.');
    return {title:p.title,sourceProgrammeId:p.sourceProgrammeId,sourceVersion:p.sourceVersion};
  }
  const objectives=strings(p.objectiveIds),tasks=strings(p.taskIds);
  if(!objectives.length||!tasks.length||objectives.some(id=>!source.objectives.some(o=>o.id===id))||tasks.some(id=>!source.tasks.some(t=>t.id===id)))fail('Map actual source objectives and tasks. Provider topics alone are not assessment alignment.');
  if(kind==='module'){
    const m=value as ReviewedModule;const lessons=strings(m.lessonIds);if(!lessons.length||lessons.some(id=>!source.lessons.some(l=>l.id===id))||tasks.some(id=>!lessons.includes(source.tasks.find(t=>t.id===id)!.lessonId)))fail('Every module task must have included teaching.');
    if(source.lessons.some(l=>lessons.includes(l.id)&&l.authoringStatus==='source-adapted'))fail('Selected source-adapted lessons still require expansion and review before they can become published course material.');
    if(source.lessons.filter(l=>lessons.includes(l.id)).some(l=>!l.teach?.length||!l.example?.answer||!l.guided?.reference)||source.tasks.filter(t=>tasks.includes(t.id)).some(t=>!t.reference||!source.rubrics.some(r=>r.id===t.rubricId)))fail('Selected modules need actual instruction, examples, guided practice and complete task/rubric records.');
    if(tasks.some(id=>source.tasks.find(t=>t.id===id)!.objectiveIds.some(o=>!objectives.includes(o))))fail('Include every task objective in the module mapping.');
    strings(m.prerequisiteModules,20).forEach(id=>{if(!isUuid(id))fail('Invalid prerequisite module.');});strings(m.requiredSections,20).forEach(id=>{if(!isUuid(id))fail('Invalid required section.');});strings(m.tools,20);strings(m.goals,10);inputText(m.deliverable,2000,1);
    for(const key of EFFORT){const range=m.effort?.[key];if(!Array.isArray(range)||range.length!==2||range.some(n=>typeof n!=='number'||!Number.isFinite(n)||n<0||n>500)||range[1]<range[0])fail('Give explicit min/max hours for all seven workload categories.');}
  }else if(kind==='section'){
    const s=value as ProviderSection;safeProviderUrl(s.url);if(!isUuid(s.resourceId)||s.license!=='link-only')fail('Link a Library resource and use link-only access.');
    for(const key of ['provider','section','coverage','gaps','provenance','access','restrictions','researchedAt'] as const)inputText(s[key],4000,1);
    strings(s.prerequisites);for(const key of ['learning','credential','exam','lab'] as const){if(!['free','paid','unknown','not-applicable'].includes(s.costs?.[key]?.status))fail('Record learning, credential, exam and lab costs separately.');inputText(s.costs[key].detail,2000,1);}
    if(tasks.some(id=>source.tasks.find(t=>t.id===id)!.objectiveIds.some(o=>!objectives.includes(o))))fail('A section mapping must identify every objective assessed by its mapped task.');
    strings(s.evidenceUrls,20).forEach(safeProviderUrl);
    if(!Array.isArray(s.studyHours)||s.studyHours.length!==2||s.studyHours.some(n=>typeof n!=='number'||!Number.isFinite(n)||n<0||n>500)||s.studyHours[1]<s.studyHours[0])fail('Estimate provider study effort separately before submitting the mapping for review.');
    const {data,error}=await supabase.from('resources').select('id,link,status').eq('id',s.resourceId).maybeSingle();if(error)throw error;if(!data||data.link!==s.url)fail('The section URL must match its Library resource.');
  }else fail('Unknown asset kind.');
  const keys=kind==='module'?['title','sourceProgrammeId','sourceVersion','lessonIds','taskIds','objectiveIds','prerequisiteModules','requiredSections','tools','goals','bridge','deliverable','effort']:['provider','title','url','resourceId','section','sourceProgrammeId','sourceVersion','objectiveIds','taskIds','prerequisites','coverage','gaps','provenance','access','restrictions','costs','license','researchedAt','evidenceUrls','studyHours'];
  const clean=Object.fromEntries(keys.map(key=>[key,p[key]]));
  if(kind==='module'){clean.bridge=p.bridge===true;clean.effort=Object.fromEntries(EFFORT.map(key=>[key,(value as ReviewedModule).effort[key]]));}
  else clean.costs=Object.fromEntries(['learning','credential','exam','lab'].map(key=>{const cost=(value as ProviderSection).costs[key as keyof ProviderSection['costs']];return [key,{status:cost.status,detail:cost.detail}];}));
  return clean;
}
const ALLOWED=new Set(['learn.microsoft.com','skillsbuild.org','www.skillsbuild.org','aws.amazon.com','skillbuilder.aws','explore.skillbuilder.aws','www.skills.google','cloud.google.com','www.cloudskillsboost.google']);
export function safeProviderUrl(value:unknown):string{
  const raw=inputText(value,2000,1);let url:URL;try{url=new URL(raw);}catch{return fail('Use a valid provider HTTPS URL.');}
  if(url.protocol!=='https:'||!ALLOWED.has(url.hostname)||url.username||url.password||url.port||[...url.searchParams.keys()].some(key=>/^(access_token|token|password|secret|auth|authorization|code|sig|signature|api_key)$/i.test(key)))fail('Use an allowed official provider HTTPS host. Private hosts, credentials, signed/authenticated URLs and custom ports are rejected.');return url.href;
}
export async function checkProviderLink(raw:string){
  let url=safeProviderUrl(raw);
  for(let i=0;i<4;i++){
    try{const r=await fetch(url,{method:'HEAD',redirect:'manual',signal:AbortSignal.timeout(7000)});
      if(r.status>=300&&r.status<400){const location=r.headers.get('location');if(!location)return {status:'needs-review',detail:'Redirect without destination.'};const next=safeProviderUrl(new URL(location,url).href);if(next!==url)return {status:'needs-review',detail:'Destination changed. Preserve the original mapping and review the replacement; no automatic substitution.'};url=next;continue;}
      return {status:r.ok?'reachable':[404,410].includes(r.status)?'unavailable':'needs-review',detail:`HTTP ${r.status}. Reachability does not verify coverage, costs, credentials or reuse permission.`};
    }catch{return {status:'needs-review',detail:'Link check could not complete. Authentication or network restrictions are not proof that a course was removed.'};}
  }return {status:'needs-review',detail:'Redirect limit reached.'};
}
export async function composeCourse(config:CourseConfig,all:CourseAsset[],old:CoursePlan|null){
  const blockers:string[]=[],warnings:string[]=[],versions:CoursePreview['assetVersions']=[],requiredSections=new Set<string>();
  const effort=Object.fromEntries(EFFORT.map(k=>[k,[0,0]])) as ReviewedModule['effort'];
  const result:ProgrammeDefinition={id:'proposal',version:'proposal',title:`Custom learning: ${config.goal}`,summary:'Composed from reviewed modules; provider learning and HailMary competency remain distinct.',coverage:'Only the selected objectives and application exercises; no whole-role employment or credential guarantee.',reviewStatus:'Published modules with recorded human reviewers; no independent competency inferred.',tools:config.tools.join(', '),workload:'See the workload breakdown.',modules:[],objectives:[],lessons:[],tasks:[],rubrics:[],placements:[],courseSources:[]};
  if(!config.moduleIds.length)blockers.push('Select at least one published module. Unreviewed previews cannot be enrolled.');
  const objectiveSources=new Map<string,{programme:ProgrammeDefinition;objective:ProgrammeDefinition['objectives'][number]}>();
  const selected=config.moduleIds.map(id=>all.find(a=>a.id===id)).filter((a):a is CourseAsset=>Boolean(a));
  const modules:CourseAsset[]=[],byId=new Map(selected.map(a=>[a.id,a])),active=new Set<string>(),seen=new Set<string>();
  function visit(asset:CourseAsset){
    if(seen.has(asset.id))return;
    if(active.has(asset.id)){blockers.push(`${asset.payload.title}: module prerequisites contain a cycle.`);return;}
    active.add(asset.id);
    if(asset.kind==='module')for(const id of (asset.payload as ReviewedModule).prerequisiteModules){const prerequisite=byId.get(id);if(prerequisite)visit(prerequisite);}
    active.delete(asset.id);seen.add(asset.id);modules.push(asset);
  }
  selected.forEach(visit);
  if(modules.length!==config.moduleIds.length)blockers.push('A selected module no longer exists.');
  const alias=(p:ProgrammeDefinition,id:string)=>`${p.id}@${p.version}::${id}`;
  for(const asset of modules){
    if(asset.kind!=='module'||!currentReview(asset)){blockers.push(`${asset.payload.title}: publication or renewed human review is required.`);continue;}
    const m=asset.payload as ReviewedModule;versions.push({id:asset.id,revision:asset.revision,required:true});
    if(!m.goals.includes(config.goalType))blockers.push(`${m.title}: the chosen goal is outside its reviewed application scope.`);
    for(const dep of m.prerequisiteModules)if(!config.moduleIds.includes(dep))blockers.push(`${m.title}: select prerequisite module ${dep}; self-reported familiarity does not grant assessed credit.`);
    for(const tool of m.tools)if(!config.tools.includes(tool))blockers.push(`${m.title}: required tool/access missing: ${tool}.`);
    m.requiredSections.forEach(id=>requiredSections.add(id));for(const k of EFFORT){effort[k][0]+=m.effort[k][0];effort[k][1]+=m.effort[k][1];}
    const source=await sourceDefinition(m.sourceProgrammeId,m.sourceVersion);
    if(m.lessonIds.some(id=>result.lessons.some(l=>l.id===alias(source,id))))warnings.push('Shared instruction/exercises are deduplicated. Module effort ranges remain conservative estimates for the selected application work.');
    const a=(id:string)=>alias(source,id);
    result.modules.push({id:asset.id,version:String(asset.revision),title:m.title,objectiveIds:m.objectiveIds.map(a)});
    result.objectives.push(...source.objectives.filter(o=>m.objectiveIds.includes(o.id)).map(o=>{
      const id=a(o.id);objectiveSources.set(id,{programme:source,objective:o});
      return {...o,id,composedSource:undefined,taskIds:o.taskIds.filter(taskId=>m.taskIds.includes(taskId)).map(a)};
    }));
    result.lessons.push(...source.lessons.filter(l=>m.lessonIds.includes(l.id)).map(l=>({...l,id:a(l.id),objectiveIds:l.objectiveIds.map(a),taskIds:l.taskIds.filter(id=>m.taskIds.includes(id)).map(a)})));
    result.tasks.push(...source.tasks.filter(t=>m.taskIds.includes(t.id)).map(t=>({...t,id:a(t.id),lessonId:a(t.lessonId),objectiveIds:t.objectiveIds.map(a),rubricId:a(t.rubricId),preparation:t.preparation.map(a),...(t.transferFor?{transferFor:a(t.transferFor)}:{})})));
    const rubricIds=new Set(source.tasks.filter(t=>m.taskIds.includes(t.id)).map(t=>t.rubricId));
    result.rubrics.push(...source.rubrics.filter(r=>rubricIds.has(r.id)).map(r=>({...r,id:a(r.id)})));
    result.placements.push(...source.placements.filter(s=>m.lessonIds.includes(s.targetId)||m.taskIds.includes(s.targetId)).map(s=>({...s,id:a(s.id),targetId:a(s.targetId),objectiveIds:s.objectiveIds.map(a),why:s.why+` Goal: ${config.goal}.`})));
    if(source.fixtures){if(result.fixtures&&JSON.stringify(result.fixtures)!==JSON.stringify(source.fixtures))blockers.push('Selected SQL modules need incompatible datasets; choose a reviewed compatible combination.');else result.fixtures=source.fixtures;}
  }
  for(const key of ['objectives','lessons'] as const){const seen=new Map<string,typeof result[typeof key][number]>();for(const row of result[key]){const prior=seen.get(row.id);if(prior)row.taskIds=[...new Set([...prior.taskIds,...row.taskIds])];seen.set(row.id,row);}result[key]=[...seen.values()] as never;}
  for(const key of ['tasks','rubrics','placements'] as const)result[key]=result[key].filter((row,index,rows)=>rows.findIndex(r=>r.id===row.id)===index) as never;
  const includedTasks=new Set(result.tasks.map(task=>task.id));
  for(const objective of result.objectives){
    const source=objectiveSources.get(objective.id);
    if(!source?.objective.taskIds.length)continue;
    const complete=source.objective.taskIds.every(id=>{
      const taskId=alias(source.programme,id);
      return objective.taskIds.includes(taskId)&&includedTasks.has(taskId);
    });
    if(complete)objective.composedSource={programmeId:source.programme.id,programmeVersion:source.programme.version,objectiveId:source.objective.id};
  }
  for(const t of result.tasks)for(const dep of t.preparation)if(!result.lessons.some(l=>l.id===dep))blockers.push(`Required teaching for ${t.title} is missing; select its reviewed prerequisite/bridge module.`);
  for(const t of result.tasks)if(t.transferFor&&!result.tasks.some(prior=>prior.id===t.transferFor))blockers.push(`The practice task aligned to ${t.title} is missing from this route.`);
  const sources:CourseAsset[]=[];
  for(const id of new Set([...config.sectionIds,...requiredSections])){
    const asset=all.find(a=>a.id===id),required=requiredSections.has(id);
    if(!asset||asset.kind!=='section'){(required?blockers:warnings).push(`Provider section ${id} is missing.`);continue;}
    const s=asset.payload as ProviderSection;
    if(!currentReview(asset)){(required?blockers:warnings).push(`${s.title}: mapping is not published/current. No required course credit is available.`);if(!required)continue;}
    if(!sourceUsable(asset))(required?blockers:warnings).push(`${s.title}: link changed, unavailable or needs a new check. Use a reviewed alternative/bridge or defer this route.`);
    if(s.taskIds.some(id=>!result.tasks.some(t=>t.id===`${s.sourceProgrammeId}@${s.sourceVersion}::${id}`))) (required?blockers:warnings).push(`${s.title}: its mapped application exercises are not in this route.`);
    sources.push(asset);versions.push({id:asset.id,revision:asset.revision,required});
    if(s.studyHours){effort.instruction[0]+=s.studyHours[0];effort.instruction[1]+=s.studyHours[1];}else(required?blockers:warnings).push(`${s.title}: study effort has not been reviewed; the total does not include this unknown duration.`);
    result.courseSources!.push({assetId:asset.id,required,resourceId:s.resourceId,url:s.url,title:s.title,taskIds:s.taskIds.map(id=>`${s.sourceProgrammeId}@${s.sourceVersion}::${id}`)});
    result.placements.push({id:'provider-'+asset.id,kind:'external-resource',targetId:s.resourceId,requirement:required?'required':'optional',why:s.coverage+' Provider study is self-report unless separately verified.',objectiveIds:s.objectiveIds.map(id=>`${s.sourceProgrammeId}@${s.sourceVersion}::${id}`)});
    if(Object.values(s.costs).some(c=>c.status==='unknown'))warnings.push(`${s.title}: one or more costs/credential conditions remain unknown; confirm with the provider.`);
  }
  const hours:[number,number]=[0,0];for(const k of EFFORT){hours[0]+=effort[k][0];hours[1]+=effort[k][1];}
  const weeks:[number,number]=[Math.ceil(hours[0]/config.hoursPerWeek),Math.ceil(hours[1]/config.hoursPerWeek)];
  if(weeks[1]>config.targetWeeks)warnings.push(`The complete route may need ${weeks[0]}–${weeks[1]} weeks at your availability, exceeding ${config.targetWeeks}. No objectives were silently removed.`);
  if(config.experience==='unsure'||config.diagnostic)warnings.push('An optional diagnostic is available in the foundation preview. It is not a required entrance test or competency evidence.');
  const preview:CoursePreview={ready:blockers.length===0,blockers:[...new Set(blockers)],warnings:[...new Set(warnings)],outcomes:result.objectives.map(o=>o.text),sampleTasks:result.tasks.filter(t=>!t.transferFor&&t.policy==='practice').slice(0,3).map(t=>({title:t.title,problem:t.problem,format:t.format})),deliverables:modules.map(a=>(a.payload as ReviewedModule).deliverable),tools:[...new Set(modules.flatMap(a=>(a.payload as ReviewedModule).tools))],prerequisites:[...new Set(modules.flatMap(a=>(a.payload as ReviewedModule).prerequisiteModules))],totalHours:hours,weeks,effort,guidance:config.experience==='upgrader'?'Choose less guidance; checkpoints still verify evidence.':'Learn → example → guided practice → independent attempt.',sources,assetVersions:versions,
    retainedEvidence:old?'Existing attempts, drafts and versions are retained. Pace/pause changes reuse the enrollment; content changes create a separate version. Related old evidence is linked, not automatically promoted into new objective credit.':'No prior evidence is presumed.',
    changes:old?[`Weekly availability: ${old.config.hoursPerWeek} → ${config.hoursPerWeek}`,`Goal: ${old.config.goal} → ${config.goal}`,`Paused: ${old.config.paused} → ${config.paused}`,JSON.stringify(old.config.moduleIds)===JSON.stringify(config.moduleIds)&&JSON.stringify(old.config.sectionIds)===JSON.stringify(config.sectionIds)?'Same reviewed content; no restart.':'Content changed; explicit consent creates a new version while keeping old work.']:['New course route; review outcomes, tools, costs and workload before enrolling.'],relatedEnrollmentId:old?.enrollment_id??null,limits:'Workload ranges are reviewer estimates including setup, practice, retries, assessments, project work and revision. Provider achievements and credentials are not HailMary competency. Live AI and deployed code evaluation are not enabled.'};
  return {preview,manifest:result};
}
