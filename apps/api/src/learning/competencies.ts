import { findSkill } from '@hailmary/types/competencies.cjs';
import type { CompetencyEvidence } from '@hailmary/types/src/competencies';
import type { Enrollment, ProgrammeDefinition } from '@hailmary/types/src/programmes';
import { objectiveEvidenceMaxAge, programmeRoute, supportedObjectives } from './programmes';

type Objective = ProgrammeDefinition['objectives'][number];
type ProgrammeIdentity = Pick<ProgrammeDefinition, 'id' | 'version'>;

const nativeFoundationMappings = {
  'ie.lesson.002.objective@foundation-native-1.0.0': 'programming.fundamentals',
  'ie.lesson.003.objective@foundation-native-1.0.0': 'programming.fundamentals',
  'ie.lesson.004.objective@foundation-native-1.0.0': 'programming.fundamentals',
  'ie.lesson.005.objective@foundation-native-1.0.0': 'programming.fundamentals',
  'ie.lesson.006.objective@foundation-native-1.0.0': 'algorithms.sequences',
};

// Exact source versions only. New curriculum versions require an explicit mapping review.
const mappings: Record<string, Record<string, string>> = {
  'sql-foundation/sql-pilot-1.0.0': {
    'select.objective@sql-pilot-1.0.0': 'databases.sql.selection',
    'inner.objective@sql-pilot-1.0.0': 'databases.sql.joins',
    'left.objective@sql-pilot-1.0.0': 'databases.sql.joins',
  },
  'sql-foundation/sql-practice-1.1.0': {
    'select.objective@sql-practice-1.1.0': 'databases.sql.selection',
    'inner.objective@sql-practice-1.1.0': 'databases.sql.joins',
    'left.objective@sql-practice-1.1.0': 'databases.sql.joins',
  },
  'independent-engineer/foundation-slice-1.0.0': {
    'ie.lesson.002.objective@foundation-slice-1.0.0': 'programming.fundamentals',
    'ie.lesson.003.objective@foundation-slice-1.0.0': 'programming.fundamentals',
    'ie.lesson.004.objective@foundation-slice-1.0.0': 'programming.fundamentals',
    'ie.lesson.005.objective@foundation-slice-1.0.0': 'programming.fundamentals',
    'ie.lesson.006.objective@foundation-slice-1.0.0': 'algorithms.sequences',
  },
  'independent-engineer/foundation-native-1.0.0': nativeFoundationMappings,
  'independent-engineer/foundation-transfer-1.1.0': {
    'ie.lesson.002.objective@foundation-transfer-1.1.0': 'programming.fundamentals',
    'ie.lesson.003.objective@foundation-transfer-1.1.0': 'programming.fundamentals',
    'ie.lesson.004.objective@foundation-transfer-1.1.0': 'programming.fundamentals',
    'ie.lesson.005.objective@foundation-transfer-1.1.0': 'programming.fundamentals',
    'ie.lesson.006.objective@foundation-transfer-1.1.0': 'algorithms.sequences',
  },
  'python-full-stack/python-full-stack-1.0.0': {
    'python-full-stack.python.objective@1': 'programming.python',
    'python-full-stack.http.objective@1': 'web.http',
    'python-full-stack.identity.objective@1': 'security.identity',
  },
};

export function objectiveSkill(programme: ProgrammeIdentity, objective: Objective) {
  const source = programme.id.startsWith('custom-') ? objective.composedSource : undefined;
  const programmeKey = source ? `${source.programmeId}/${source.programmeVersion}` : `${programme.id}/${programme.version}`;
  const objectiveKey = `${source?.objectiveId ?? objective.id}@${objective.version}`;
  const skillId = mappings[programmeKey]?.[objectiveKey];
  return skillId ? findSkill(skillId) : undefined;
}

export function objectiveEvidence(enrollment: Enrollment, programme: ProgrammeDefinition, now: number) {
  const definitions = { ...programme, objectives: programme.objectives.map(objective => ({ ...objective, required: true })) };
  return {
    historical: new Set(supportedObjectives(enrollment,definitions,now)),
    fresh: new Set(supportedObjectives(enrollment,definitions,now,now-objectiveEvidenceMaxAge)),
  };
}

export function competencyEvidence(enrollment: Enrollment, programme: ProgrammeDefinition, now: number): CompetencyEvidence[] {
  if (enrollment.archived_at || enrollment.programme_id !== programme.id || enrollment.version !== programme.version) return [];
  const { historical, fresh } = objectiveEvidence(enrollment, programme, now);
  return programme.objectives.flatMap(objective => {
    const skill = objectiveSkill(programme, objective);
    if (!skill) return [];
    const tasks = programme.tasks.filter(task => objective.taskIds.includes(task.id) || task.objectiveIds.includes(objective.id));
    const practice = tasks.find(task => !task.transferFor);
    const attempted = tasks.some(task => (enrollment.state.taskEvidence[task.id]?.attempts ?? 0) > 0);
    const status = fresh.has(objective.id) ? 'supported' : historical.has(objective.id) ? 'stale' : attempted ? 'review-pending' : 'unknown';
    return [{ skillId: skill.id, skillTitle: skill.title, programmeId: programme.id, programmeVersion: programme.version,
      objectiveId: objective.id, objectiveVersion: objective.version, objectiveTitle: objective.text, status,
      href: programmeRoute(enrollment.id, practice?.lessonId, practice?.id, practice ? 'attempt' : 'learn') }];
  });
}
