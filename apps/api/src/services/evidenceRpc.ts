import { supabase } from '../lib/supabase';
import { ApiError } from '../middleware/errorHandler';

export async function evidenceRpc(name: string, args: Record<string, unknown>) {
  const { data, error } = await supabase.rpc(name, args);
  if (error) {
    const status = ({ PT400: 400, PT403:403, PT404: 404, PT409: 409 } as Record<string, number>)[error.code];
    if (status) throw new ApiError(status, status === 404 ? 'ATTEMPT_NOT_FOUND' : status === 409 ? 'ATTEMPT_CONFLICT' : status === 403 ? 'FORBIDDEN' : 'VALIDATION_ERROR', error.message);
    throw error;
  }
  return data;
}
