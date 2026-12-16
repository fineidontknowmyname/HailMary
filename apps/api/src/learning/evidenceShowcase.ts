import { createHash } from 'node:crypto';
import { supabase } from '../lib/supabase';
import { ownerCompetencies } from './ownerCompetencies';
import type { ShowcaseChoice, ShowcaseClaim, ShowcaseTarget } from '@hailmary/types/src/evidenceShowcase';

const key = (values: unknown[]) => createHash('sha256').update(JSON.stringify(values)).digest('hex');
type Candidate = {key:string; claim:ShowcaseClaim; portfolioEligible:boolean; resumeEligible:boolean; projectId?:string};
export async function showcaseCandidates(owner:string): Promise<Candidate[]> {
  const [competencies, links, projects, reviews, enrollments] = await Promise.all([
    ownerCompetencies(owner),
    supabase.from('learning_project_links').select('project_id,enrollment_id,revision,shared_revision,source').eq('user_id',owner),
    supabase.from('hailmary_projects').select('id,title,sync_to_portfolio,sync_to_resume').eq('user_id',owner),
    supabase.from('learning_project_reviews').select('id,project_id,revision,reviewer_id,verdict,created_at').eq('user_id',owner).order('created_at',{ascending:false}).order('id',{ascending:false}),
    supabase.from('learning_enrollments').select('id').eq('user_id',owner).is('archived_at',null)
  ]);
  for (const result of [links, projects, reviews, enrollments]) if(result.error)throw result.error;
  const candidates:Candidate[] = competencies.items.filter(item=>item.status==='supported').map(item=>({
    key:key(['competency',item.enrollmentId,item.programmeVersion,item.objectiveId,item.objectiveVersion,item.skillId]),
    claim:{kind:'competency',title:item.skillTitle,detail:item.objectiveTitle,version:item.objectiveVersion},portfolioEligible:true,resumeEligible:true
  }));
  for(const link of links.data??[]) {
    const project=projects.data?.find(p=>p.id===link.project_id);
    const review=reviews.data?.find(r=>r.project_id===link.project_id&&Number(r.revision)===Number(link.revision));
    if(!project||!enrollments.data?.some(e=>e.id===link.enrollment_id)||link.shared_revision===null||Number(link.shared_revision)!==Number(link.revision)||!review||review.verdict!=='supported'||!review.reviewer_id||review.reviewer_id===owner)continue;
    candidates.push({key:key(['project',link.project_id,Number(link.revision),review.id,project.title]),claim:{kind:'project',title:project.title,detail:'Current project artifacts, testing and defense received human review support. This is not a competency or credential award.',version:`Evidence revision ${link.revision}`},portfolioEligible:project.sync_to_portfolio===true,resumeEligible:project.sync_to_resume===true,projectId:project.id});
  }
  return candidates;
}
export async function showcaseChoices(owner:string):Promise<ShowcaseChoice[]> {
  const [candidates,selected]=await Promise.all([showcaseCandidates(owner),supabase.from('learning_showcase_selections').select('claim_key,target').eq('user_id',owner)]);
  if(selected.error)throw selected.error;
  const rows=selected.data??[];
  return [...new Set([...candidates.map(c=>c.key),...rows.map(r=>r.claim_key)])].map(k=>{
    const c=candidates.find(c=>c.key===k);
    return {key:k,claim:c?.claim??null,portfolioEligible:c?.portfolioEligible??false,resumeEligible:c?.resumeEligible??false,portfolio:rows.some(r=>r.claim_key===k&&r.target==='portfolio'),resume:rows.some(r=>r.claim_key===k&&r.target==='resume')};
  });
}
// Only whitelisted display fields leave the private evidence boundary. Missing evidence fails closed.
export async function projectedShowcase(owner:string,target:ShowcaseTarget):Promise<ShowcaseClaim[]> {
  try {
    const {data,error}=await supabase.from('learning_showcase_selections').select('claim_key').eq('user_id',owner).eq('target',target);
    if(error||!data?.length)return [];
    const selected=new Set(data.map(row=>row.claim_key));
    return (await showcaseCandidates(owner)).filter(c=>selected.has(c.key)&&(target==='portfolio'?c.portfolioEligible:c.resumeEligible)).map(c=>c.claim);
  } catch { return []; }
}
