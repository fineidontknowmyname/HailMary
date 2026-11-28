import { create } from 'zustand';
import { api } from '../lib/api';
import { useAuthStore } from '../auth/authStore';
export interface SafeQuestion {
  id: string;
  section: string;
  question_text: string;
  options: string[];
  difficulty: 'easy' | 'medium' | 'hard';
  company_tags: string[];
  dataCtx?: string;
}

export interface GradedAnswer {
  questionId: string;
  questionText: string;
  options: string[];
  selectedOptionIndex: number;
  correctAnswerIndex: number;
  isCorrect: boolean;
  explanation: string;
  section: string;
}

export interface SectionBreakdown {
  section: string;
  total: number;
  correct: number;
  score: number;
}

export interface GradedResult {
  attemptId: string;
  evidenceType: string;
  contentVersion: string;
  rubricVersion: string;
  totalQuestions: number;
  totalCorrect: number;
  percentageScore: number;
  timeTakenSeconds: number;
  sectionBreakdowns: SectionBreakdown[];
  gradedAnswers: GradedAnswer[];
}

export type AssessmentStatus = 'idle' | 'in-progress' | 'completed';
interface AttemptStart {
  attemptId: string;
  ownerId: string;
  questions: SafeQuestion[];
  remainingSeconds: number;
  result: GradedResult | null;
}
export interface AssessmentState {
  status: AssessmentStatus;
  assessmentType: 'mock' | 'codevita' | null;
  questions: SafeQuestion[];
  answers: (number | null)[];
  currentQuestionIndex: number;
  timeLeftSeconds: number;
  result: GradedResult | null;
  error: string | null;
  busy: boolean;
  ownerId: string | null;
  attemptId: string | null;
  deadlineEpoch: number;
  autoSubmitted: boolean;
  startAssessment: (type: 'mock' | 'codevita') => Promise<void>;
  selectAnswer: (questionIndex: number, optionIndex: number) => void;
  nextQuestion: () => void;
  prevQuestion: () => void;
  jumpToQuestion: (index: number) => void;
  skipQuestion: () => void;
  tickTimer: () => void;
  submitAssessment: () => Promise<void>;
  resetAssessment: () => void;
}
const initialState = {
  status: 'idle' as AssessmentStatus, assessmentType: null, questions: [], answers: [], currentQuestionIndex: 0,
  timeLeftSeconds: 0, result: null, error: null, busy: false, ownerId: null, attemptId: null, deadlineEpoch: 0, autoSubmitted: false,
};
function draftKey(owner: string, attempt: string) { return `hailmary:assessment-draft:${owner}:${attempt}`; }
function readStorage(key: string) { try { return sessionStorage.getItem(key); } catch { return null; } }
function writeStorage(key: string, value: string | null) {
  try { if (value === null) sessionStorage.removeItem(key); else sessionStorage.setItem(key, value); } catch { return; }
}
export const useAssessmentStore = create<AssessmentState>((set, get) => ({
  ...initialState,
  startAssessment: async variant => {
    if (get().busy) return;
    const owner = useAuthStore.getState().user?.id;
    if (!owner) { set({ error: 'Sign in to start an assessment.' }); return; }
    set({ busy: true, error: null });
    const key = `hailmary:assessment-start:${owner}:${variant}`;
    const existing = readStorage(key);
    const request = existing && /^[0-9a-f-]{36}$/i.test(existing) ? existing : crypto.randomUUID();
    writeStorage(key, request);
    try {
      const data = await api.post<AttemptStart>('/api/assessments/start', { variant, request_id: request });
      if (useAuthStore.getState().user?.id !== owner) return;
      if (data.ownerId !== owner) throw new Error('The returned attempt does not belong to this account.');
      let answers: (number | null)[] = Array(data.questions.length).fill(null);
      try {
        const draft = JSON.parse(readStorage(draftKey(owner, data.attemptId)) || 'null');
        if (Array.isArray(draft) && draft.length === answers.length && draft.every((answer, index) => answer === null || (Number.isInteger(answer) && answer >= -1 && answer < data.questions[index].options.length))) answers = draft;
      } catch { answers = Array(data.questions.length).fill(null); }
      writeStorage(key, null);
      set({ ...initialState, ownerId: owner, attemptId: data.attemptId, assessmentType: variant, questions: data.questions, answers,
        status: data.result ? 'completed' : 'in-progress', result: data.result,
        deadlineEpoch: Date.now() + data.remainingSeconds * 1000, timeLeftSeconds: data.remainingSeconds });
    } catch (failure) {
      if (useAuthStore.getState().user?.id === owner) set({ error: failure instanceof Error ? failure.message : 'Assessment could not be started.', busy: false });
    }
  },
  selectAnswer: (index, option) => {
    const state = get();
    if (state.busy || state.status !== 'in-progress' || !state.questions[index] || option < -1 || option >= state.questions[index].options.length) return;
    const answers = [...state.answers]; answers[index] = option;
    set({ answers });
    if (state.ownerId && state.attemptId) writeStorage(draftKey(state.ownerId, state.attemptId), JSON.stringify(answers));
  },
  nextQuestion: () => set(state => ({ currentQuestionIndex: Math.min(state.questions.length - 1, state.currentQuestionIndex + 1) })),
  prevQuestion: () => set(state => ({ currentQuestionIndex: Math.max(0, state.currentQuestionIndex - 1) })),
  jumpToQuestion: index => { if (index >= 0 && index < get().questions.length) set({ currentQuestionIndex: index }); },
  skipQuestion: () => { const state = get(); if (state.answers[state.currentQuestionIndex] == null) state.selectAnswer(state.currentQuestionIndex, -1); state.nextQuestion(); },
  tickTimer: () => {
    const state = get();
    if (state.status !== 'in-progress') return;
    const seconds = Math.max(0, Math.ceil((state.deadlineEpoch - Date.now()) / 1000));
    set({ timeLeftSeconds: seconds });
    if (seconds === 0 && !state.autoSubmitted) { set({ autoSubmitted: true }); void get().submitAssessment(); }
  },
  submitAssessment: async () => {
    const state = get();
    if (state.busy || state.status !== 'in-progress' || !state.attemptId) return;
    if (!state.ownerId || useAuthStore.getState().user?.id !== state.ownerId) { set({ ...initialState, error: 'Sign in again to resume your attempt.' }); return; }
    set({ busy: true, error: null });
    try {
      const result = await api.post<GradedResult>('/api/assessments', { attempt_id: state.attemptId,
        answers: state.questions.map((question, index) => ({ questionId: question.id, selectedOptionIndex: state.answers[index] ?? null })) });
      if (useAuthStore.getState().user?.id !== state.ownerId || get().attemptId !== state.attemptId) return;
      writeStorage(draftKey(state.ownerId, state.attemptId), null);
      set({ status: 'completed', result, busy: false });
    } catch (failure) {
      if (get().attemptId === state.attemptId) set({ busy: false, error: failure instanceof Error ? failure.message : 'Submission failed. Your answers remain available; retry safely.' });
    }
  },
  resetAssessment: () => set(initialState),
}));
useAuthStore.subscribe((current, previous) => {
  if (current.user?.id !== previous.user?.id) {
    const state = useAssessmentStore.getState();
    if (state.ownerId && state.attemptId) writeStorage(draftKey(state.ownerId, state.attemptId), null);
    if (previous.user?.id) {
      try {
        const keys: string[] = [];
        for (let index = 0; index < sessionStorage.length; index++) {
          const key = sessionStorage.key(index);
          if (key && (key.startsWith(`hailmary:assessment-draft:${previous.user.id}:`) || key.startsWith(`hailmary:assessment-start:${previous.user.id}:`))) keys.push(key);
        }
        keys.forEach(key => writeStorage(key, null));
      } catch { state.resetAssessment(); }
    }
    state.resetAssessment();
  }
});
