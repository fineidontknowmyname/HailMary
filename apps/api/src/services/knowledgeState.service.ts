import { supabase } from '../lib/supabase';



function normaliseTopics(topics: string[]): string[] {
  return [...new Set(topics.map((t) => t.trim().toLowerCase()).filter(Boolean))];
}

async function resourceTopics(resourceId: string): Promise<string[]> {
  const { data } = await supabase
    .from('resources')
    .select('tags, domains')
    .eq('id', resourceId)
    .single();

  return normaliseTopics([...(data?.tags ?? []), ...(data?.domains ?? [])]);
}

export const knowledgeState = {
  resourceTopics,

  listForUser: async (userId: string) => {
    const { data, error } = await supabase
      .from('learner_knowledge_state')
      .select('topic, status, source, confidence, last_verified_at, last_tested_at, last_struggled_at, struggle_count, last_misconception, difficulty, solved_streak, hard_skips, updated_at, evidence_type, evidence_id')
      .eq('user_id', userId);

    if (error) throw error;

    return (data ?? []).map((row) => ({
      topic: row.topic,
      status: row.evidence_type === 'legacy_unverified' ? 'legacy_unverified' : row.status,
      source: row.source,
      confidence: row.confidence,
      lastVerifiedAt: null,
      evidenceType: row.evidence_type,
      evidenceId: row.evidence_id,
      lastTestedAt: row.last_tested_at,
      lastStruggledAt: row.last_struggled_at,
      struggleCount: row.struggle_count ?? 0,
      lastMisconception: row.last_misconception ?? null,
      difficulty: row.difficulty,
      solvedStreak: row.solved_streak,
      hardSkips: row.hard_skips,
      updatedAt: row.updated_at,
    }));
  },

  strugglingTopics: async (userId: string, limit = 8): Promise<string[]> => {
    const { data } = await supabase
      .from('learner_knowledge_state')
      .select('topic, last_struggled_at, last_tested_at, status')
      .eq('user_id', userId)
      .or('source.eq.struggle,status.eq.weak')
      .order('updated_at', { ascending: false })
      .limit(limit);

    return (data ?? []).map((r) => r.topic);
  },
};
