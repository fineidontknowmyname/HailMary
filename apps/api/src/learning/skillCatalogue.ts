import type { ProviderSection, ReviewedModule, SkillCourseCatalogue } from '@hailmary/types/src/courseBuilder';
import { assets, currentReview, sourceDefinition, sourceUsable } from './courseBuilder';
import { objectiveSkill } from './competencies';

export async function skillCatalogue(): Promise<SkillCourseCatalogue> {
  const available = (await assets()).filter(a=>a.kind!=='programme');
  const versions = new Map(available.map(a=>[JSON.stringify([a.payload.sourceProgrammeId,a.payload.sourceVersion]),a.payload]));
  const definitions = new Map<string,Awaited<ReturnType<typeof sourceDefinition>>|null>();
  const entries=[...versions];
  for(let offset=0;offset<entries.length;offset+=6)await Promise.all(entries.slice(offset,offset+6).map(async ([key,source])=>{
    try { definitions.set(key,await sourceDefinition(source.sourceProgrammeId,source.sourceVersion)); }
    catch { definitions.set(key,null); }
  }));
  const items = available.map(asset=>{
    const mapping=asset.payload as ReviewedModule|ProviderSection;
    const source=definitions.get(JSON.stringify([mapping.sourceProgrammeId,mapping.sourceVersion]));
    const skills=source?.objectives.flatMap(objective=>{
      if(!mapping.objectiveIds.includes(objective.id)||!source.tasks.some(task=>mapping.taskIds.includes(task.id)&&task.objectiveIds.includes(objective.id)))return [];
      const skill=objectiveSkill(source,objective);
      return skill?[skill.id]:[];
    })??[];
    const evidenceObjectives=asset.kind==='module'&&source?source.objectives.flatMap(objective=>{
      const skill=objectiveSkill(source,objective);
      if(!skill||!mapping.objectiveIds.includes(objective.id)||!objective.taskIds.length)return [];
      const includedTaskIds=source.tasks.filter(t=>mapping.taskIds.includes(t.id)&&t.objectiveIds.includes(objective.id)).map(t=>t.id);
      const transfers=source.tasks.filter(t=>t.transferFor&&t.objectiveIds.includes(objective.id)&&source.tasks.some(prior=>prior.id===t.transferFor&&prior.objectiveIds.includes(objective.id))).map(t=>({taskId:t.id,practiceId:t.transferFor!}));
      return [{key:JSON.stringify([source.id,source.version,objective.id,objective.version]),skillId:skill.id,requiredTaskIds:objective.taskIds,includedTaskIds,transfers}];
    }):[];
    return {...asset,skillIds:[...new Set(skills)],evidenceObjectives,readyForPlanning:Boolean(source&&(asset.kind==='module'?currentReview(asset):sourceUsable(asset)))};
  });
  return {modules:items.filter(a=>a.kind==='module'),providers:items.filter(a=>a.kind==='section')};
}
