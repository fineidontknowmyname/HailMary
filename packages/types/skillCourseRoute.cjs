// Require the full pinned objective, a mapped practice and a transfer in the same source version.
function evidenceSkillsForModules(modules) {
  const objectives = new Map();
  for (const module of modules) {
    if (!module.readyForPlanning) continue;
    for (const item of module.evidenceObjectives ?? []) {
      if (!objectives.has(item.key)) objectives.set(item.key,{...item,included:new Set()});
      for (const id of item.includedTaskIds) objectives.get(item.key).included.add(id);
    }
  }
  return [...new Set([...objectives.values()].filter(row=>
    row.requiredTaskIds.every(id=>row.included.has(id)) &&
    row.transfers.some(t=>row.included.has(t.taskId)&&row.included.has(t.practiceId))).map(row=>row.skillId))];
}

function recommendedSkillModules(catalogue, skillId, goal, preferEvidence = false) {
  const byId = new Map(catalogue.modules.map(item => [item.id,item]));
  const providerById = new Map(catalogue.providers.map(item => [item.id,item]));
  const candidates = catalogue.modules.filter(item => item.readyForPlanning && item.skillIds?.includes(skillId));
  const proposals = candidates.flatMap(candidate => {
    const target = candidate.payload;
    const ordered = [];
    const visited = new Set(), active = new Set();
    function visit(id) {
      if (visited.has(id)) return true;
      const asset = byId.get(id);
      if (!asset?.readyForPlanning || active.has(id)) return false;
      const module = asset.payload;
      if (module.requiredSections.some(section => !providerById.get(section)?.readyForPlanning)) return false;
      active.add(id);
      if (!module.prerequisiteModules.every(visit)) return false;
      active.delete(id);
      visited.add(id);
      ordered.push(asset);
      return true;
    }
    if (!visit(candidate.id)) return [];
    const common = target.goals.filter(scope => ordered.every(asset => (asset.payload).goals.includes(scope)));
    if (!common.length) return [];
    return [{ ordered, goalType:common.includes(goal)?goal:common[0], target:candidate, evidenceCapable:evidenceSkillsForModules(ordered).includes(skillId) }];
  });
  return proposals.sort((a,b)=>Number(b.goalType===goal)-Number(a.goalType===goal)
    || (preferEvidence?Number(b.evidenceCapable)-Number(a.evidenceCapable):0)
    || a.ordered.length-b.ordered.length || a.target.payload.title.localeCompare(b.target.payload.title) || a.target.id.localeCompare(b.target.id))[0];
}
module.exports = { recommendedSkillModules, evidenceSkillsForModules };

