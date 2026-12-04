import { supabase } from './supabase';
import { ApiError } from '../middleware/errorHandler';

export async function requireApprovedResources(ids: string[]) {
  if (!ids.length) return;
  const { data, error } = await supabase.from('resources').select('id').in('id', ids).eq('status', 'approved');
  if (error) throw error;
  const found = new Set((data ?? []).map(row => String(row.id).toLowerCase()));
  if (ids.some(id => !found.has(id.toLowerCase()))) throw new ApiError(400, 'INVALID_REFERENCE', 'Select resources that are currently available in the library.');
}
