export interface ShowcaseClaim {
  kind: 'competency' | 'project';
  title: string;
  detail: string;
  version: string;
}
export type ShowcaseTarget = 'portfolio' | 'resume';
export interface ShowcaseChoice { key: string; claim: ShowcaseClaim | null; portfolio: boolean; resume: boolean; portfolioEligible: boolean; resumeEligible: boolean }
