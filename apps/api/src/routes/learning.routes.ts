import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { ApiError, catchAsync } from '../middleware/errorHandler';
import type { AuthenticatedRequest } from '../types/express';
import type { LearningState } from '@hailmary/types/src/learning';
import { supabase } from '../lib/supabase';
import { checkerAvailable } from '../learning/evaluate';
import { initialState, publicContent, publicState } from '../learning/engine';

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
  res.json({ success: true, data: { format: 'hailmary-learning-v1', exportedAt: new Date().toISOString(), state: record.state } });
}));
router.post('/*', catchAsync<AuthenticatedRequest>(async () => {
  throw new ApiError(409, 'LEGACY_WORKSPACE_ARCHIVED', 'The original SQL workspace is preserved as a read-only archive. Continue your version-pinned SQL enrollment in Learning Studio; export remains available.');
}));
export default router;
