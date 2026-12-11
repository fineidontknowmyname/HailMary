import type { CourseAsset, ReviewedModule, SkillCourseCatalogue } from '@hailmary/types/src/courseBuilder';

export function recommendedSkillModules(catalogue: SkillCourseCatalogue, skillId: string, goal: string) {
  const byId = new Map(catalogue.modules.map(item => [item.id,item]));
  const providerById = new Map(catalogue.providers.map(item => [item.id,item]));
  const candidates = catalogue.modules.filter(item => item.readyForPlanning && item.skillIds?.includes(skillId));
  const proposals = candidates.flatMap(candidate => {
    const target = candidate.payload as ReviewedModule;
    const ordered: CourseAsset[] = [];
    const visited = new Set<string>(), active = new Set<string>();
    function visit(id: string): boolean {
      if (visited.has(id)) return true;
      const asset = byId.get(id);
      if (!asset?.readyForPlanning || active.has(id)) return false;
      const module = asset.payload as ReviewedModule;
      if (module.requiredSections.some(section => !providerById.get(section)?.readyForPlanning)) return false;
      active.add(id);
      if (!module.prerequisiteModules.every(visit)) return false;
      active.delete(id);
      visited.add(id);
      ordered.push(asset);
      return true;
    }
    if (!visit(candidate.id)) return [];
    const common = target.goals.filter(scope => ordered.every(asset => (asset.payload as ReviewedModule).goals.includes(scope)));
    if (!common.length) return [];
    return [{ ordered, goalType:common.includes(goal)?goal:common[0], target:candidate }];
  });
  return proposals.sort((a,b)=>Number(b.goalType===goal)-Number(a.goalType===goal)
    || a.ordered.length-b.ordered.length || a.target.payload.title.localeCompare(b.target.payload.title) || a.target.id.localeCompare(b.target.id))[0];
}
