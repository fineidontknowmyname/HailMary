export interface SpecializationPlanState {
 decision:'unselected'|'candidate'|'deferred'; rationale:string;
 author:string; reviewer:string; maintainer:string;
 authorHours:number; reviewHours:number; maintenanceHours:number;
 capacityUrl:string; capacityCheckedAt:string;
 reuse:{moduleId:string;why:string}[];
 gates:Record<string,{status:'pending'|'blocked'|'evidence-recorded';note:string;url:string;checkedAt:string}>;
}
export interface SpecializationPlan { course_id:string;revision:number;state:SpecializationPlanState;updated_at?:string }
export interface SpecializationSpec { id:string;title:string;prerequisites:string[];shared:string[];outcome:string }
export interface SpecializationBacklog {version:string;demand:{windowDays:number;minimumCount:number;meaning:string};gates:{id:string;title:string;why:string}[];courses:SpecializationSpec[]}
