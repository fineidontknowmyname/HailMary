import type { StateCreator } from 'zustand';
import type { Intel } from '@hailmary/types';
import { api } from '../lib/api';

export interface IntelSlice {
  intel: Intel[];
  isLoading: boolean;
  error: unknown;
  fetchIntel: () => Promise<void>;
}

export const createIntelSlice: StateCreator<IntelSlice> = (set) => {
  let current: AbortController | null = null;
  return {
    intel: [], isLoading: false, error: null,
    fetchIntel: async () => {
      current?.abort();
      const request = new AbortController();
      current = request;
      set({ isLoading: true, error: null });
      try {
        const data = await api.get<Intel[]>('/api/intel', { signal: request.signal });
        if (!request.signal.aborted) set({ intel: data, isLoading: false });
      } catch (error) {
        if (!request.signal.aborted) set({ error, isLoading: false });
      } finally {
        if (current === request) current = null;
      }
    },
  };
};
