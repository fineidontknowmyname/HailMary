import type { AuthenticatedRequest } from '../types/express';
import { supabase } from '../lib/supabase';
import { catchAsync } from '../middleware/errorHandler';
import { evidenceRpc } from '../services/evidenceRpc';

export const ProgressController = {
  getMissionLog: catchAsync<AuthenticatedRequest>(async (req, res) => {
    const user = req.user;
    
    const { data, error } = await supabase
      .from('user_progress')
      .select('resource_id, completed_at, challenge_completed, feynman_response, verified_by, evidence_type, evidence_id')
      .eq('user_id', user.id);

    if (error) throw error;

    const mappedData = (data || []).map(row => ({
      userId: user.id,
      intelId: row.resource_id,
      completedAt: row.completed_at,
      challengeCompleted: row.challenge_completed,
      feynmanResponse: row.feynman_response,
      verifiedBy: row.verified_by,
      evidenceType: row.evidence_type,
      evidenceId: row.evidence_id,
    }));

    res.status(200).json({ success: true, data: mappedData });
  }),

  markIntelComplete: catchAsync<AuthenticatedRequest>(async (req, res) => {
    const user = req.user;
    const { intelId } = req.body;

    if (!intelId) {
      return res.status(400).json({ success: false, error: 'intelId is required' });
    }

    await evidenceRpc('set_resource_completion', { p_user: user.id, p_resource: intelId, p_complete: true });
    res.status(200).json({ success: true });
  }),

  removeIntelProgress: catchAsync<AuthenticatedRequest>(async (req, res) => {
    const user = req.user;
    const { intelId } = req.params;

    await evidenceRpc('set_resource_completion', { p_user: user.id, p_resource: intelId, p_complete: false });
    res.status(200).json({ success: true });
  })
};
