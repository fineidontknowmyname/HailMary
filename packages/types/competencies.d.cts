import type { SkillDefinition } from './src/competencies';

export const skills: readonly SkillDefinition[];
export function findSkill(name: string): SkillDefinition | undefined;
