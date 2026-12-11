import type { Enrollment, ProgrammeDefinition, ProgrammeFocus, ProgrammeTask } from '@hailmary/types/src/programmes';
import { competencyEvidence } from './competencies';
import { programmeRoute } from './programmes';
import { eligibleFreshTransfer, isProtectedTask, lessonPrerequisites, taskPrerequisites } from './reviewPolicy';

export function programmeFocus(e: Enrollment, p: ProgrammeDefinition, now: number, paused: boolean, blockedTaskIds: string[]): ProgrammeFocus[] {
  const blocked = new Set(blockedTaskIds);
  const reviews = Object.values(e.state.humanReviews ?? {});
  const activeReconstruction = Object.values(e.state.reconstruction ?? {}).some(record => record.status === 'active');
  const latestReview = (task: ProgrammeTask) => reviews
    .filter(review => review.taskId === task.id && review.taskVersion === task.version && Date.parse(review.submittedAt) <= Date.parse(review.reviewedAt) && Date.parse(review.reviewedAt) <= now)
    .sort((a, b) => Date.parse(b.reviewedAt) - Date.parse(a.reviewedAt) || Number(b.verdict === 'revise') - Number(a.verdict === 'revise'))[0];

  return competencyEvidence(e, p, now).map(entry => {
    const { objectiveId, objectiveTitle, skillId, skillTitle, status: evidence } = entry;
    const row = { objectiveId, objectiveTitle, skillId, skillTitle, evidence };
    const suggest = (reason: string, lessonId: string, title: string, stage = 'learn', taskId?: string) => ({
      ...row, reason, next: { title, href: programmeRoute(e.id, lessonId, taskId, stage) },
    });
    if (evidence === 'supported') return { ...row, reason: 'Reviewed source work and delayed independent transfer support this objective in this version.' };
    if (paused || activeReconstruction) return { ...row, reason: paused ? 'Resume the course plan to get a recommendation.' : 'Finish or end your unaided reconstruction before switching activities.' };

    const objective = p.objectives.find(item => item.id === objectiveId)!;
    const aligned = p.tasks.filter(task => objective.taskIds.includes(task.id) || task.objectiveIds.includes(objectiveId));
    const transfer = aligned.find(task => !blocked.has(task.id) && eligibleFreshTransfer(e, p, task, now));
    if (transfer) return suggest('A changed task is available after the review and practice interval. Submit it independently for review.', transfer.lessonId, transfer.title, 'attempt', transfer.id);

    const available = aligned.filter(task => !task.transferFor && !blocked.has(task.id) && task.requirement !== 'remedial')
      .sort((a, b) => Number(b.requirement === 'required') - Number(a.requirement === 'required'));
    const task = available.find(candidate => {
      const review = latestReview(candidate);
      const attempts = e.state.taskEvidence[candidate.id];
      return !attempts?.attempts || review?.verdict === 'revise' || (!review && attempts.evaluated && !attempts.passed);
    }) ?? (evidence === 'stale' ? available[0] : undefined);
    if (!task) return { ...row, reason: available.length ? 'Check attempts and feedback for review or transfer status.' : 'No mapped practice is available. Check the course plan for blocked or missing content.' };

    const lesson = p.lessons.find(item => item.id === task.lessonId);
    if (!lesson) return { ...row, reason: 'The mapped teaching step is unavailable in this version.' };
    const missing = new Set(taskPrerequisites(e, p, task));
    if (!e.state.studied.includes(lesson.id)) missing.add(lesson.id);
    for (const id of missing) {
      for (const prerequisite of lessonPrerequisites(p, id)) {
        if (!e.state.studied.includes(prerequisite)) missing.add(prerequisite);
      }
    }
    if (missing.size) {
      const prerequisite = p.lessons.find(item => missing.has(item.id) && lessonPrerequisites(p, item.id).every(id => e.state.studied.includes(id)));
      if (!prerequisite) return { ...row, reason: 'Required teaching is unavailable in this version.' };
      return suggest(prerequisite.id === lesson.id ? 'Study the teaching for this objective, then try its mapped task.' : 'Complete this prerequisite before attempting the mapped task.', prerequisite.id, prerequisite.title);
    }
    const review = latestReview(task);
    const attempts = e.state.taskEvidence[task.id];
    if (review?.verdict === 'revise' || (!review && attempts?.evaluated && !attempts.passed)) {
      const remedial = aligned.find(candidate => candidate.requirement === 'remedial' && !isProtectedTask(candidate)
        && !blocked.has(candidate.id) && !e.state.taskEvidence[candidate.id]?.attempts && !taskPrerequisites(e,p,candidate).length);
      if (remedial && e.state.studied.includes(remedial.lessonId)) {
        return suggest('Try this bridge exercise before revising your original attempt.', remedial.lessonId, remedial.title, 'attempt', remedial.id);
      }
      return suggest('Use the worked example to address the review or failed check before revising your attempt.', lesson.id, `Revisit example · ${lesson.title}`, 'example');
    }
    return suggest(evidence === 'stale' ? 'Refresh older evidence with current practice and review.' : 'Attempt this task and record your reasoning and checks.', lesson.id, task.title, 'attempt', task.id);
  });
}
