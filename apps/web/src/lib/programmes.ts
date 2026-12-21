import type { Enrollment, ProgrammeChecklist, ProgrammeDefinition, ProgrammeFocus } from '@hailmary/types/src/programmes';
export interface ProgrammeSummary {
  enrollmentId: string; programmeId: string; title: string; version: string; archived: boolean; studied: number; attempted: number; attempts: number;
  evaluated: number; passed: number; demonstrated: number; due: number; resumeHref: string; note: string;
}
export interface ProgrammeWorkspace { enrollment: Enrollment; programme: ProgrammeDefinition; checklist: ProgrammeChecklist[]; summary: ProgrammeSummary; focus?: ProgrammeFocus[]; studioLiveAi?: boolean; courseStatus?: {planId:string|null;paused:boolean;checks:{id:string;title:string;why:string;required:boolean;taskIds?:string[]}[]} }
export const programmeHref = (id: string, lesson?: string, task?: string, stage = 'learn') => `/learn/enrollments/${id}${lesson ? `/lessons/${encodeURIComponent(lesson)}` : ''}${task ? `/tasks/${encodeURIComponent(task)}` : ''}?stage=${stage}`;
export const programmeCatalogueHref = (id: string, version?: string) => '/learn?' + new URLSearchParams({course:id,...(version?{version}:{})}).toString();
