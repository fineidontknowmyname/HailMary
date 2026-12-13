import type { CourseAsset, SkillCourseCatalogue } from './src/courseBuilder';
export function recommendedSkillModules(catalogue: SkillCourseCatalogue, skillId: string, goal: string): { ordered: CourseAsset[]; goalType: string; target: CourseAsset } | undefined;
