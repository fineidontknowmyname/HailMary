export type ProgrammeDraftCopy = {
  taskId: string;
  answer: string;
  reasoning: string;
  verification?: string;
  savedAt?: string;
};

export function programmeDraftStorageKey(owner: string, enrollmentId: string, taskId: string) {
  return `hm:programme-draft:${owner}:${enrollmentId}:${taskId}`;
}

export function readProgrammeDraftCopy(storage: Pick<Storage, 'getItem'>, key: string, taskId: string): ProgrammeDraftCopy | null {
  try {
    const value: unknown = JSON.parse(storage.getItem(key) ?? 'null');
    if (!value || typeof value !== 'object') return null;
    const draft = value as Partial<ProgrammeDraftCopy>;
    if (draft.taskId !== taskId || typeof draft.answer !== 'string' || typeof draft.reasoning !== 'string') return null;
    if (draft.verification !== undefined && typeof draft.verification !== 'string') return null;
    if (draft.savedAt !== undefined && (typeof draft.savedAt !== 'string' || !Number.isFinite(Date.parse(draft.savedAt)))) return null;
    return {
      taskId,
      answer: draft.answer,
      reasoning: draft.reasoning,
      ...(typeof draft.verification === 'string' ? { verification: draft.verification } : {}),
      ...(typeof draft.savedAt === 'string' ? { savedAt: draft.savedAt } : {}),
    };
  } catch {
    return null;
  }
}

export function sameProgrammeDraft(left: ProgrammeDraftCopy, right: ProgrammeDraftCopy) {
  return left.answer === right.answer
    && left.reasoning === right.reasoning
    && (left.verification ?? '') === (right.verification ?? '');
}

export function programmeDraftConflict(local: ProgrammeDraftCopy | null, account: ProgrammeDraftCopy | undefined) {
  return Boolean(local && account && !sameProgrammeDraft(local, account));
}

export function preferredProgrammeDraft(local: ProgrammeDraftCopy | null, account: ProgrammeDraftCopy | undefined, taskId: string): ProgrammeDraftCopy {
  if (!account) return local ?? { taskId, answer: '', reasoning: '', verification: '' };
  if (local && Date.parse(local.savedAt ?? '') > Date.parse(account.savedAt ?? '')) return local;
  return account;
}
