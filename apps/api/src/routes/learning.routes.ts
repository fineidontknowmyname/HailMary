import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { ApiError, catchAsync } from '../middleware/errorHandler';
import type { AuthenticatedRequest } from '../types/express';
import type { LearningState } from '@hailmary/types/src/learning';
import { supabase } from '../lib/supabase';
import { checkerAvailable } from '../learning/evaluate';
import { initialState, publicContent, publicState, transition } from '../learning/engine';

const router = Router();
const local = (req: AuthenticatedRequest) => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress || '');
router.get('/content', (_req, res) => res.json({ success: true, data: publicContent() }));
router.use(requireAuth);
async function load(userId: string) {
  const { data, error } = await supabase.from('learning_workspaces').select('revision,state').eq('user_id', userId).maybeSingle();
  if (error) throw new ApiError(503, 'LEARNING_STORAGE_UNAVAILABLE', 'Learning storage is unavailable. The learning workspace migration must be installed.');
  return { revision: Number(data?.revision || 0), state: data?.state?.version ? data.state as LearningState : initialState() };
}
router.get('/state', catchAsync<AuthenticatedRequest>(async (req, res) => {
  const record = await load(req.user.id);
  res.json({ success: true, data: { ...record, state: publicState(record.state), aiAvailable: false, checkerAvailable: checkerAvailable() && local(req) } });
}));
router.get('/export', catchAsync<AuthenticatedRequest>(async (req, res) => {
  const record = await load(req.user.id);
  res.json({ success: true, data: { format: 'hailmary-learning-v1', exportedAt: new Date().toISOString(), state: publicState(record.state) } });
}));
router.post('/*', catchAsync<AuthenticatedRequest>(async (req, res) => {
  const input = req.body;
  if (!req.is('application/json') || !input || Array.isArray(input) || !Number.isSafeInteger(input.revision) || !input.payload || typeof input.payload !== 'object' || Array.isArray(input.payload)) throw new ApiError(400, 'VALIDATION_ERROR', 'Send a learning action, payload and saved revision.');
  const record = await load(req.user.id);
  if (record.revision !== input.revision) throw new ApiError(409, 'LEARNING_CONFLICT', 'Your learning record changed in another tab. Reload saved state before retrying.');
  const { state, result } = await transition(record.state, req.path.slice(1), input.payload, local(req));
  const { data, error } = await supabase.rpc('save_learning_workspace', { p_user_id: req.user.id, p_revision: record.revision, p_state: state });
  if (error) throw new ApiError(error.code === 'PT409' ? 409 : 503, 'LEARNING_SAVE_FAILED', error.code === 'PT409' ? 'Your learning record changed. Refresh before retrying.' : 'Your learning record could not be saved. Keep your input and retry.');
  res.json({ success: true, data: { revision: Number(data), state: publicState(state), result, aiAvailable: false, checkerAvailable: checkerAvailable() && local(req) } });
}));
export default router;
