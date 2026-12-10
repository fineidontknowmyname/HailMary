import { aiService, FEYNMAN_EVALUATOR } from '../services/aiService';
import type { AiMode } from '../services/aiService';
import { ApiError, catchAsync } from '../middleware/errorHandler';
import { supabase } from '../lib/supabase';
import { evidenceRpc } from '../services/evidenceRpc';
import { createHash } from 'node:crypto';
import type { AuthenticatedRequest } from '../types/express';

const VALID_MODES: AiMode[] = ['tutor', 'debugger'];
const MAX_QUESTION_LENGTH = 1000;


export const AIController = {
  askDoubt: catchAsync<AuthenticatedRequest>(async (req, res) => {
    const { intelId, question, mode } = req.body;

    if (typeof intelId!=='string' || !/^[0-9a-f-]{36}$/i.test(intelId) || !question) {
      return res.status(400).json({
        success: false,
        error: 'Provide an approved resource identifier and a question.'
      });
    }

    if (typeof question !== 'string' || question.length > MAX_QUESTION_LENGTH) {
      return res.status(400).json({
        success: false,
        error: `question must be ${MAX_QUESTION_LENGTH} characters or fewer`,
      });
    }

    // Validate mode if provided, default to 'tutor'
    const resolvedMode: AiMode = VALID_MODES.includes(mode) ? mode : 'tutor';
    const {data:resource,error}=await supabase.from('resources').select('id,title,description,tags').eq('id',intelId).eq('status','approved').maybeSingle();
    if(error)throw error;
    if(!resource)throw new ApiError(400,'INVALID_REFERENCE','Resource not available.');
    const context={title:resource.title,description:resource.description??'',tags:resource.tags??[]};

    const answer = await aiService.resolveDoubt(req.user.id, question, context, resolvedMode);
    if (answer === null) throw new ApiError(503, 'AI_UNAVAILABLE', 'AI feedback is temporarily unavailable. You can continue studying without it.');

    res.set('Cache-Control','no-store').status(200).json({ success: true, data: answer });
  }),
  getChallenge: catchAsync<AuthenticatedRequest>(async (req, res) => {
    const { data: resource, error } = await supabase.from('resources').select('id,title,description,tags').eq('id', req.body.intelId).eq('status','approved').maybeSingle();
    if (error) throw error;
    if (!resource) throw new ApiError(400, 'INVALID_REFERENCE', 'Resource not available.');
    const context = { title: resource.title, description: resource.description ?? '', tags: resource.tags ?? [] };
    const challenge = await aiService.generateChallenge(resource.id, context);
    const data = await evidenceRpc('begin_assessment', {
      p_user: req.user.id, p_request: req.body.request_id, p_kind: 'reflection', p_variant: null, p_resource: resource.id,
      p_version: createHash('sha256').update(JSON.stringify({ context, challenge })).digest('hex'),
      p_questions: [{ id: resource.id, question_text: challenge }], p_secret: { context }, p_duration: 86400,
    });
    res.set('Cache-Control','no-store');
    res.json({ success: true, data: { attemptId: data.attemptId, challenge: data.questions[0].question_text, result: data.result, submittedResponse: data.submittedResponse } });
  }),
  submitFeynman: catchAsync<AuthenticatedRequest>(async (req, res) => {
    const claim = await evidenceRpc('claim_reflection', { p_user: req.user.id, p_attempt: req.body.attempt_id, p_response: req.body.response });
    if (claim.result) { res.json({ success: true, data: claim.result }); return; }
    const evaluation = await aiService.evaluateFeynman(req.user.id, claim.context, claim.challenge, claim.response);
    const data = await evidenceRpc('finish_reflection', { p_user: req.user.id, p_attempt: req.body.attempt_id, p_token: claim.token,
      p_evaluation: { ...evaluation, evaluator: evaluation.verifiedBy === 'ai' ? FEYNMAN_EVALUATOR : 'none' } });
    res.set('Cache-Control','no-store');
    res.json({ success: true, data });
  }),
};
