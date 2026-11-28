import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../auth/useAuth';
import { api } from '../lib/api';
import type { UserProgress } from '@hailmary/types';

export function useProgress() {
  const { user } = useAuth();
  const ownerRef = useRef<string | null>(user?.id ?? null);
  ownerRef.current = user?.id ?? null;
  const [loadedOwner, setLoadedOwner] = useState<string | null>(null);
  const [entries, setEntries] = useState<UserProgress[]>([]);
  const [completed, setCompleted] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProgress = useCallback(async () => {
    if (!user) {
      setEntries([]);
      setCompleted(new Set());
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await api.get<UserProgress[]>('/api/progress');
      if (ownerRef.current !== user.id) return;
      setEntries(data);
      setCompleted(new Set(data.map(r => r.intelId)));
      setLoadedOwner(user.id);
    } catch (err) {
      if (ownerRef.current !== user.id) return;
      console.error('Failed to fetch Mission Log:', err);
      setError(err instanceof Error ? err.message : 'Failed to load progress.');
    } finally {
      if (ownerRef.current === user.id) setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchProgress();
  }, [fetchProgress]);

  async function toggleComplete(intelId: string) {
    if (!user) return;

    const wasCompleted = completed.has(intelId);

    setCompleted(prev => {
      const next = new Set(prev);
      if (wasCompleted) next.delete(intelId); else next.add(intelId);
      return next;
    });

    try {
      if (wasCompleted) {
        await api.delete(`/api/progress/${intelId}`);
      } else {
        await api.post(`/api/progress`, { intelId });
      }

      if (ownerRef.current === user.id) fetchProgress();
    } catch (err) {
      if (ownerRef.current !== user.id) return;
      console.error('Failed to sync progress to server:', err);

      setCompleted(prev => {
        const next = new Set(prev);
        if (wasCompleted) next.add(intelId); else next.delete(intelId);
        return next;
      });
    }
  }

  return {
    entries: loadedOwner === user?.id ? entries : [],
    completed: loadedOwner === user?.id ? completed : new Set<string>(),
    loading,
    error,
    toggleComplete,
    refresh: fetchProgress,
    isComplete: (id: string) => loadedOwner === user?.id && completed.has(id),
  };
}
