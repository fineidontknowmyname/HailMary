import { supabase } from '../lib/supabase';
import { ApiError, catchAsync } from '../middleware/errorHandler';
import { aiService } from '../services/aiService';
import { knowledgeState } from '../services/knowledgeState.service';
import type { AuthenticatedRequest } from '../types/express';

const MAX_MESSAGE_LENGTH = 1000;
const SESSION_FIELDS = 'id, resource_id, planned_minutes, actual_minutes, status, created_at, ended_at, active_seconds, last_heartbeat_at, elapsed_seconds, reported_minutes, time_source, completion_result';

function recoveryState(session: Record<string, unknown>) {
  const heartbeat = typeof session.last_heartbeat_at === 'string' ? Date.parse(session.last_heartbeat_at) : NaN;
  return { ...session, requires_resume: session.status === 'paused' || (session.status === 'active' && (!Number.isFinite(heartbeat) || Date.now() - heartbeat > 90000)) };
}

async function transition(req: AuthenticatedRequest, action: string) {
  const body = req.body;
  const { data, error } = await supabase.rpc('transition_study_session', {
    p_user: req.user.id, p_action: action, p_session: body.session_id ?? null,
    p_resource: body.resource_id ?? null, p_plan: body.planned_minutes ?? null,
    p_request: body.request_id ?? null, p_feeling: body.feeling ?? null, p_reported: body.reported_minutes ?? null,
  });
  if (error) {
    const status = ({ PT400: 400, PT404: 404, PT409: 409 } as Record<string, number>)[error.code];
    if (status) throw new ApiError(status, status === 404 ? 'SESSION_NOT_FOUND' : status === 409 ? 'SESSION_CONFLICT' : 'VALIDATION_ERROR', error.message);
    throw error;
  }
  return ['start', 'heartbeat', 'pause', 'resume'].includes(action) ? recoveryState(data) : data;
}

export const SessionsController = {
  start: catchAsync<AuthenticatedRequest>(async (req, res) => {
    const data = await transition(req, 'start');
    res.json({ success: true, data });
  }),
  end: catchAsync<AuthenticatedRequest>(async (req, res) => {
    res.json({ success: true, data: await transition(req, 'complete') });
  }),
  heartbeat: catchAsync<AuthenticatedRequest>(async (req, res) => {
    res.json({ success: true, data: await transition(req, 'heartbeat') });
  }),
  pause: catchAsync<AuthenticatedRequest>(async (req, res) => {
    res.json({ success: true, data: await transition(req, 'pause') });
  }),
  resume: catchAsync<AuthenticatedRequest>(async (req, res) => {
    res.json({ success: true, data: await transition(req, 'resume') });
  }),
  abandon: catchAsync<AuthenticatedRequest>(async (req, res) => {
    res.json({ success: true, data: await transition(req, 'abandon') });
  }),
  active: catchAsync<AuthenticatedRequest>(async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const { data, error } = await supabase.from('study_sessions')
      .select(`${SESSION_FIELDS}, resources(id, title, description, type, source, link, depth, understanding, tags, domains)`)
      .eq('user_id', req.user.id).in('status', ['active', 'paused']).order('created_at', { ascending: true }).limit(100);
    if (error) throw error;
    res.json({ success: true, data: (data ?? []).map(item => recoveryState(item)) });
  }),
  status: catchAsync<AuthenticatedRequest>(async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const { data, error } = await supabase.from('study_sessions').select(SESSION_FIELDS)
      .eq('id', req.params.id).eq('user_id', req.user.id).maybeSingle();
    if (error) throw error;
    if (!data) throw new ApiError(404, 'SESSION_NOT_FOUND', 'Session not found.');
    res.json({ success: true, data: recoveryState(data) });
  }),
  aiTutor: catchAsync<AuthenticatedRequest>(async (req, res) => {
    const user_id = req.user.id;
    const { resource_id, user_message } = req.body;

    if (typeof user_message !== 'string' || !user_message.trim()) {
      return res.status(400).json({ success: false, error: 'user_message is required' });
    }
    if (user_message.length > MAX_MESSAGE_LENGTH) {
      return res.status(400).json({ success: false, error: `user_message must be ${MAX_MESSAGE_LENGTH} characters or fewer` });
    }

    const { data: resource, error: lookupError } = await supabase.from('resources')
      .select('title,description,tags').eq('id', resource_id).eq('status', 'approved').maybeSingle();
    if (lookupError) throw lookupError;
    if (!resource) throw new ApiError(400, 'INVALID_REFERENCE', 'Resource not available.');
    const struggles = await knowledgeState.strugglingTopics(user_id);
    const context = { title: resource.title, description: resource.description ?? '', tags: resource.tags ?? [] };
    const ai_response = await aiService.tutorSession(user_id, context, user_message, struggles);
    if (ai_response === null) throw new ApiError(503, 'AI_UNAVAILABLE', 'Tutor feedback is temporarily unavailable.');

    const { error: insertError } = await supabase
      .from('ai_doubts')
      .insert([{
        user_id,
        resource_id,
        user_message,
        ai_response
      }]);

    if (insertError) throw insertError;

    res.status(200).json({ success: true, data: { ai_response } });
  }),
};
