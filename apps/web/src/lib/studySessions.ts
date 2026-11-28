import type { Intel } from '@hailmary/types';

export interface SessionOutcome {
  sessionId: string;
  resourceId: string;
  status: 'completed' | 'abandoned';
  actualMinutes: number;
  elapsedMinutes: number;
  reportedMinutes: number | null;
  timeSource: string;
  totalSessions: number;
  totalMinutes: number;
  isMilestone: boolean;
  needsAITutor: boolean;
}
export interface StudySession {
  id: string;
  resource_id: string;
  planned_minutes: number;
  actual_minutes: number;
  active_seconds: number;
  status: 'active' | 'paused' | 'completed' | 'abandoned';
  created_at: string;
  last_heartbeat_at: string | null;
  time_source: string;
  requires_resume?: boolean;
  completion_result: SessionOutcome | null;
  resources?: Intel | null;
}
export function sessionChanged() {
  window.dispatchEvent(new Event('hailmary-session-changed'));
}
export function pendingStartKey(userId: string, resourceId: string) {
  return `hailmary:pending-session:${userId}:${resourceId}`;
}
export function pausedSession(session: StudySession) {
  return session.status === 'paused' || session.requires_resume === true;
}
export function readPendingStart(key: string) {
  try { return sessionStorage.getItem(key); } catch { return null; }
}
export function writePendingStart(key: string, value: string | null) {
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch { return; }
}
