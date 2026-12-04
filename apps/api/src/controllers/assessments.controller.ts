import type { AuthenticatedRequest } from '../types/express';
import { supabase } from '../lib/supabase';
import { catchAsync } from '../middleware/errorHandler';
import { prepareAssessment } from '../services/assessmentBank';
import { evidenceRpc } from '../services/evidenceRpc';

export const AssessmentsController = {
  start: catchAsync<AuthenticatedRequest>(async (req, res) => {
    const { variant, request_id } = req.body;
    const bank = prepareAssessment(variant);
    const data = await evidenceRpc('begin_assessment', {
      p_user: req.user.id, p_request: request_id, p_kind: 'mcq', p_variant: variant, p_resource: null,
      p_version: bank.version, p_questions: bank.questions, p_secret: bank.secret, p_duration: bank.duration,
    });
    res.set('Cache-Control', 'no-store');
    res.json({ success: true, data });
  }),
  submit: catchAsync<AuthenticatedRequest>(async (req, res) => {
    const data = await evidenceRpc('submit_objective_attempt', { p_user: req.user.id, p_attempt: req.body.attempt_id, p_answers: req.body.answers });
    res.set('Cache-Control', 'no-store');
    res.json({ success: true, data });
  }),
  history: catchAsync<AuthenticatedRequest>(async (req, res) => {
    const { data, error } = await supabase.from('assessment_results')
      .select('id, company_simulated, score, total_questions, time_taken_seconds, section_breakdown, created_at, evidence_type, attempt_id')
      .eq('user_id', req.user.id).order('created_at', { ascending: false }).limit(20);
    if (error) throw error;
    res.set('Cache-Control', 'no-store');
    res.json({ success: true, data: (data ?? []).map(row => ({
      id: row.id, variant: row.company_simulated, score: row.score, totalQuestions: row.total_questions,
      timeTakenSeconds: row.time_taken_seconds, sectionBreakdown: row.section_breakdown, createdAt: row.created_at,
      evidenceType: row.evidence_type, attemptId: row.attempt_id,
    })) });
  }),
};
