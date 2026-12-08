export interface Fixture { customers: (string | number)[][]; orders: number[][] }
export interface LearningTask { id: string; title: string; problem: string; rubric: string[] }
export interface LearningLesson {
  id: string; title: string; objective: string; prerequisites: string; estimate: string; teach: string[];
  example: { problem: string; sql: string; trace: string[]; verify: string; mistakes: string; tradeoff: string };
  guided: { prompt: string; scaffold: string }; task: LearningTask;
}
export interface LearningContent {
  version: string; fixtures: Fixture; lessons: LearningLesson[]; project: LearningTask;
  sources: { title: string; url: string; mapping: string; verification: string; cost: string; credential?: string }[];
}
export interface QueryResult { ok: boolean; passed?: boolean; error?: string; evaluator?:string; preview?: { columns: string[]; rows: (string | number | null)[][] } }
export interface LearningAttempt {
  id: string; requestId: string; taskId: string; version: string; query: string; reasoning: string; submittedAt: string;
  mode: string; assistance: Record<string, number | boolean>; referencePreviouslyViewed: boolean; result: QueryResult;
  explanationStatus: string; evaluator: string; revisionId: string | null; delayedEligible: boolean;
}
export interface LearningState {
  version: string; consent: boolean; profile: { route: string; hours: number } | null;
  studied: string[]; guided: string[]; drafts: Record<string, { query: string; reasoning: string; savedAt: string }>;
  attempts: LearningAttempt[]; exposure: Record<string, Record<string, number | boolean>>;
  active: { taskId: string; seed?: string; startedAt: string; revisionId: string | null; fixture?: Fixture } | null;
  revision: { id: string; taskId: string; days: number; dueAt: string; status: string }[];
  events: { time: string; action: string; detail: string }[]; aiCalls: number; activeSeconds: number; outsideMinutes: number;
}
export interface LearningSnapshot { state: LearningState; revision: number; aiAvailable: boolean; checkerAvailable: boolean }
