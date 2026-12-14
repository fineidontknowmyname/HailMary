import type { OpportunitySource } from '@hailmary/types/src/candidate';
import { supabase } from '../lib/supabase';
import { fetchOpportunityFeed } from '../learning/opportunity';
import { evidenceRpc } from './evidenceRpc';

const refreshMs = 6 * 60 * 60 * 1000;
const retryMs = 30 * 60 * 1000;

export async function syncOpportunitySource(source: OpportunitySource) {
  // Atomic database claim avoids overlapping remote requests across instances.
  const started = new Date().toISOString();
  const { data, error } = await supabase.from('career_opportunity_sources')
    .update({ attempted_at: started }).eq('id', source.id).eq('enabled', true)
    .or('attempted_at.is.null,attempted_at.lt.' + new Date(Date.now() - retryMs).toISOString())
    .select('id').maybeSingle();
  if (error) throw error;
  if (!data) return { status: 'skipped', count: 0 };
  try {
    const jobs = await fetchOpportunityFeed(source);
    const applied = await evidenceRpc('sync_career_opportunities', { p_source: source.id, p_checked: started, p_jobs: jobs });
    return { status: applied ? 'synced' : 'skipped', count: applied ? jobs.length : 0 };
  } catch {
    await evidenceRpc('sync_career_opportunities', { p_source: source.id, p_checked: started, p_jobs: null });
    return { status: 'failed', count: 0 };
  }
}

export async function syncDueOpportunitySources() {
  const { data, error } = await supabase.from('career_opportunity_sources').select('*').eq('enabled', true)
    .or('attempted_at.is.null,attempted_at.lt.' + new Date(Date.now() - refreshMs).toISOString())
    .order('attempted_at', { ascending: true, nullsFirst: true }).limit(5);
  if (error) throw error;
  for (const source of (data ?? []) as OpportunitySource[]) await syncOpportunitySource(source);
}
