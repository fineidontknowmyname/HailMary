import type { CourseAsset, SkillCourseCatalogue } from './src/courseBuilder';
export function recommendedSkillModules(catalogue: SkillCourseCatalogue, skillId: string, goal: string, preferEvidence?: boolean): { ordered: CourseAsset[]; goalType: string; target: CourseAsset; evidenceCapable: boolean } | undefined;
export function evidenceSkillsForModules(modules: CourseAsset[]): string[];
