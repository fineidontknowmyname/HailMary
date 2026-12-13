import type { ProviderSection, ReviewedModule, SkillCourseCatalogue } from '@hailmary/types/src/courseBuilder';
import { assets, currentReview, sourceDefinition, sourceUsable } from './courseBuilder';
import { objectiveSkill } from './competencies';

export async function skillCatalogue(): Promise<SkillCourseCatalogue> {
  const available = (await assets()).filter(a=>a.kind!=='programme');
  const versions = new Map(available.map(a=>[JSON.stringify([a.payload.sourceProgrammeId,a.payload.sourceVersion]),a.payload]));
  const definitions = new Map(await Promise.all(Array.from(versions,async ([key,source])=>{
    try { return [key,await sourceDefinition(source.sourceProgrammeId,source.sourceVersion)] as const; }
    catch { return [key,null] as const; }
  })));
  const items = available.map(asset=>{
    const mapping=asset.payload as ReviewedModule|ProviderSection;
    const source=definitions.get(JSON.stringify([mapping.sourceProgrammeId,mapping.sourceVersion]));
    const skills=source?.objectives.flatMap(objective=>{
      if(!mapping.objectiveIds.includes(objective.id)||!source.tasks.some(task=>mapping.taskIds.includes(task.id)&&task.objectiveIds.includes(objective.id)))return [];
      const skill=objectiveSkill(source,objective);
      return skill?[skill.id]:[];
    })??[];
    return {...asset,skillIds:[...new Set(skills)],readyForPlanning:Boolean(source&&(asset.kind==='module'?currentReview(asset):sourceUsable(asset)))};
  });
  return {modules:items.filter(a=>a.kind==='module'),providers:items.filter(a=>a.kind==='section')};
}
