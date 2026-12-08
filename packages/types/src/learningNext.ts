export interface LearningAction { title:string; href:string; why:string; enrollmentId:string }
export interface ReviewAction extends LearningAction { reviewId:string; dueAt:string; originalDueAt:string|null; minutes:number; revision:number; source?:'review'|'reconstruction';taskId?:string }
export interface LearningNext {
  continue: LearningAction|null; next:LearningAction|null; reviews:ReviewAction[]; dueCount:number; deferredByBudget:number;
  studied:number; attempts:number; warnings:string[];
  reentry?: {recapHref:string;practiceHref:string}|null;
  reducedCount?:number; blockedCount?:number; mixed?:boolean; progressScope?:string;
}
