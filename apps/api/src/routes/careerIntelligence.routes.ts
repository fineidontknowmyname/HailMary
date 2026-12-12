import { Router } from 'express';
import { createHash } from 'node:crypto';
import { findSkill } from '@hailmary/types/competencies.cjs';
import type { OpportunitySource, ResumeInput } from '@hailmary/types/src/candidate';
import type { AuthenticatedRequest } from '../types/express';
import { requireAuth } from '../middleware/auth';
import { ApiError, catchAsync } from '../middleware/errorHandler';
import { supabase } from '../lib/supabase';
import { evidenceRpc } from '../services/evidenceRpc';
import { analyzeResume, resumeRubric } from '../learning/candidate';
import { publicHttps } from '../learning/opportunity';
import { staffAccess, isUuid } from '../learning/courseBuilder';
import { syncOpportunitySource } from '../services/opportunitySync';

const router = Router();
const versions = 'id,created_at,input,analysis';
const sources = 'id,company,adapter,board,official_url,review_note,enabled,checked_at,attempted_at,failure';
const listings = 'source_id,external_id,title,company,location,url,skill_ids,requirements,kind,technical_relevance,posted_at,checked_at,first_seen_at,open,vtu_registered';
function invalid(message: string): never { throw new ApiError(400, 'VALIDATION_ERROR', message); }
function bounded(value: unknown, max: number, min = 0): string {
  if (typeof value !== 'string' || value.length > max || value.trim().length < min || value.includes('\u0000')) return invalid('Check the text length and format.');
  return value.trim();
}
function url(value: unknown) {
  try { return publicHttps(value); } catch { return invalid('Enter a public HTTPS source or application URL.'); }
}
function uuid(value: unknown): string { if (!isUuid(value)) return invalid('Choose a valid record.'); return value as string; }
function resume(body: Record<string, unknown>): ResumeInput {
  const format = body?.format, values = body?.targetSkills;
  if (format !== 'pdf' && format !== 'docx' && format !== 'text') return invalid('Choose PDF, DOCX or text.');
  if (!Array.isArray(values) || values.length > 10 || values.some(v => typeof v !== 'string' || findSkill(v)?.id !== v)) return invalid('Choose up to ten canonical target skills.');
  const input: ResumeInput = { text: bounded(body.text, 18000, 40), format, targetRole: bounded(body.targetRole, 160), targetSkills: [...new Set(values)].sort() };
  if (Buffer.byteLength(JSON.stringify(input)) > 58000) return invalid('Resume text exceeds the supported encoded size.');
  return input;
}

router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
router.get('/opportunities', catchAsync(async (req, res) => {
  const q = bounded(req.query.q ?? '', 100), kind = req.query.kind ?? 'all';
  const technical = req.query.technical ?? 'all';
  const offset = Number(req.query.offset ?? 0);
  if (typeof kind !== 'string' || typeof technical !== 'string' || !['all','internship','job'].includes(kind) || !['all','technical','uncertain'].includes(technical) || !Number.isSafeInteger(offset) || offset < 0 || offset > 10000) return invalid('Invalid opportunity filter.');
  const { data: approved, error: sourceError } = await supabase.from('career_opportunity_sources').select('id,checked_at').eq('enabled', true);
  if (sourceError) throw sourceError;
  const ids = (approved ?? []).filter(row => row.checked_at).map(row => row.id);
  if (!ids.length) return res.json({ success: true, data: { items: [], next: null, enabledSources: approved?.length ?? 0 } });
  let query = supabase.from('career_opportunities').select(listings).in('source_id', ids).eq('open', true).is('suppressed_at',null);
  if (q) query = query.ilike('title', '%' + q.replace(/[\\%_]/g, '\\$&') + '%');
  if (req.query.url) {
    const canonical = new URL(url(req.query.url));
    canonical.search = '';
    query = query.eq('url', canonical.toString());
  }
  if (kind !== 'all') query = query.eq('kind', kind);
  if (technical !== 'all') query = query.eq('technical_relevance', technical);
  const { data, error } = await query.order('checked_at', { ascending: false }).order('source_id').order('external_id').range(offset, offset + 30);
  if (error) throw error;
  return res.json({ success: true, data: { items: (data ?? []).slice(0, 30), next: (data ?? []).length > 30 && offset + 30 <= 10000 ? offset + 30 : null, enabledSources: approved?.length ?? 0 } });
}));
router.use(requireAuth);
router.get('/resume', catchAsync<AuthenticatedRequest>(async (req, res) => {
  const { data, error } = await supabase.from('career_resume_versions').select(versions).eq('user_id', req.user.id).order('created_at', { ascending: false }).limit(20);
  if (error) throw error;
  res.json({ success: true, data: data ?? [] });
}));
router.post('/resume/preview', catchAsync<AuthenticatedRequest>(async (req, res) => {
  res.json({ success: true, data: analyzeResume(resume(req.body)) });
}));
router.post('/resume', catchAsync<AuthenticatedRequest>(async (req, res) => {
  if (req.body?.consent !== true) return invalid('Confirm the corrected text and private storage.');
  const input = resume(req.body), analysis = analyzeResume(input);
  const fingerprint = createHash('sha256').update(JSON.stringify([resumeRubric, input])).digest('hex');
  const saved = await evidenceRpc('save_career_resume', { p_user: req.user.id, p_fingerprint: fingerprint, p_input: input, p_analysis: analysis });
  res.json({ success: true, data: saved });
}));
router.delete('/resume/:id', catchAsync<AuthenticatedRequest>(async (req, res) => {
  const { error } = await supabase.from('career_resume_versions').delete().eq('id', uuid(req.params.id)).eq('user_id', req.user.id);
  if (error) throw error;
  res.json({ success: true, data: { deleted: true } });
}));
router.get('/review-access', catchAsync<AuthenticatedRequest>(async (req, res) => {
  const { data, error } = await supabase.from('learning_review_staff').select('can_review,active').eq('user_id', req.user.id).maybeSingle();
  if (error) throw error;
  res.json({ success: true, data: { allowed: Boolean(data?.active && data.can_review) } });
}));
router.post('/reports', catchAsync<AuthenticatedRequest>(async (req, res) => {
  const b = req.body, kind = b?.kind;
  if (!['suggestion','scam','closed','incorrect'].includes(kind)) return invalid('Choose a report type.');
  const id = uuid(b.id);
  const canonical = new URL(url(b.url)); canonical.search = '';
  const { error } = await supabase.from('career_opportunity_reports').insert({ id, user_id: req.user.id, kind, url: canonical.toString(), note: bounded(b.note, 2000, 3) });
  if (error && error.code !== '23505') throw error;
  res.json({ success: true, data: { received: true } });
}));
router.use('/review', catchAsync<AuthenticatedRequest>(async (req, _res, next) => { await staffAccess(req.user.id, true); next(); }));
router.get('/review', catchAsync(async (_req, res) => {
  const [registered, reports, history] = await Promise.all([
    supabase.from('career_opportunity_sources').select(sources).order('company').limit(100),
    supabase.from('career_opportunity_reports').select('id,url,kind,note,status,resolution').eq('status','pending').order('created_at',{ascending:false}).limit(100),
    supabase.from('career_opportunity_sync_history').select('source_id,attempted_at,status,listing_count').order('attempted_at',{ascending:false}).limit(100),
  ]);
  if (registered.error) throw registered.error;
  if (reports.error) throw reports.error;
  if (history.error) throw history.error;
  res.json({ success: true, data: { sources: registered.data ?? [], reports: reports.data ?? [], history: history.data ?? [] } });
}));
router.post('/review/sources', catchAsync<AuthenticatedRequest>(async (req, res) => {
  const b = req.body, adapter = b?.adapter, board = bounded(b?.board, 100, 1);
  if (b.attested !== true || !['greenhouse','lever'].includes(adapter) || !/^[a-zA-Z0-9_-]+$/.test(board)) return invalid('Confirm source ownership, permission and supported board.');
  const { data, error } = await supabase.from('career_opportunity_sources').insert({
    company: bounded(b.company, 160, 1), adapter, board: board.toLowerCase(), official_url: url(b.officialUrl),
    review_note: bounded(b.note, 2000, 12), reviewed_by: req.user.id,
  }).select(sources).single();
  if (error) throw error;
  res.json({ success: true, data });
}));
router.post('/review/sources/:id/sync', catchAsync(async (req, res) => {
  const { data, error } = await supabase.from('career_opportunity_sources').select(sources).eq('id', uuid(req.params.id)).single();
  if (error) throw error;
  res.json({ success: true, data: await syncOpportunitySource(data as OpportunitySource) });
}));
router.post('/review/sources/:id/disable', catchAsync(async (req, res) => {
  const { error } = await supabase.from('career_opportunity_sources').update({ enabled: false }).eq('id', uuid(req.params.id));
  if (error) throw error;
  res.json({ success: true, data: { disabled: true } });
}));
router.post('/review/sources/:id/enable', catchAsync<AuthenticatedRequest>(async (req, res) => {
  if (req.body?.attested !== true) return invalid('Confirm ownership and permitted access again.');
  const { error } = await supabase.from('career_opportunity_sources').update({
    enabled: true, review_note: bounded(req.body.note, 2000, 12), reviewed_at: new Date().toISOString(), reviewed_by: req.user.id,
    checked_at: null, attempted_at: null, failure: null,
  }).eq('id', uuid(req.params.id)).eq('enabled', false);
  if (error) throw error;
  res.json({ success: true, data: { enabled: true } });
}));
router.post('/review/vtu', catchAsync(async (req, res) => {
  const b = req.body;
  if (b?.registered !== null && typeof b?.registered !== 'boolean') return invalid('Choose confirmed, unregistered or unknown.');
  const { error } = await supabase.from('career_opportunities').update({ vtu_registered: b.registered })
    .eq('source_id', uuid(b.sourceId)).eq('external_id', bounded(b.externalId, 150, 1));
  if (error) throw error;
  res.json({ success: true, data: { updated: true } });
}));
router.post('/review/reports/:id', catchAsync<AuthenticatedRequest>(async (req, res) => {
  const status = req.body?.status;
  if (status !== 'resolved' && status !== 'dismissed') return invalid('Choose a moderation result.');
  const { error } = await supabase.from('career_opportunity_reports').update({ status, resolution: bounded(req.body.note, 2000, 12), reviewed_by: req.user.id, reviewed_at: new Date().toISOString() }).eq('id', uuid(req.params.id)).eq('status','pending');
  if (error) throw error;
  res.json({ success: true, data: { reviewed: true } });
}));
router.post('/review/suppress', catchAsync(async (req, res) => {
  const canonical = new URL(url(req.body?.url));
  canonical.search = '';
  const { data, error } = await supabase.from('career_opportunities').update({
    suppressed_at: new Date().toISOString(), suppression_note: bounded(req.body.note, 2000, 12),
  }).eq('url', canonical.toString()).select('source_id');
  if (error) throw error;
  res.json({ success: true, data: { count: data?.length ?? 0 } });
}));
export default router;
