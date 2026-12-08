import type { AuthenticatedRequest } from '../types/express';
import { supabase } from '../lib/supabase';
import { ApiError, catchAsync } from '../middleware/errorHandler';
import { pathsService } from '../services/paths.service';
import { requireApprovedResources } from '../lib/resourceReferences';

const PATH_FIELDS = ['domain', 'language', 'level', 'goal'] as const;

export const PathsController = {
  list: catchAsync<AuthenticatedRequest>(async (req, res) => {
    const { data, error } = await supabase
      .from('user_paths')
      .select('id,user_id,domain,language,level,goal,path_order,created_at,revision')
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: true });

    if (error) throw error;
    res.status(200).json({ success: true, data: data ?? [] });
  }),

  create: catchAsync<AuthenticatedRequest>(async (req, res) => {
    const { domain } = req.body;
    if (typeof domain !== 'string' || !domain.trim()) {
      return res.status(400).json({ success: false, error: 'domain is required' });
    }

    const providedOrder = Array.isArray(req.body.path_order)
      ? req.body.path_order.filter((id: unknown): id is string => typeof id === 'string')
      : null;

    const path_order = providedOrder && providedOrder.length > 0
      ? providedOrder
      : await pathsService.seedOrder(domain);

    const row: Record<string, unknown> = { user_id: req.user.id, domain: domain.trim(), path_order };
    await requireApprovedResources(path_order);
    for (const field of ['language', 'level', 'goal'] as const) {
      if (typeof req.body[field] === 'string') row[field] = req.body[field];
    }

    const { data, error } = await supabase
      .from('user_paths')
      .insert(row)
      .select()
      .single();

    if (error) throw error;
    res.status(201).json({ success: true, data });
  }),

  update: catchAsync<AuthenticatedRequest>(async (req, res) => {
    const { id } = req.params;
    const { data: previous, error: readError } = await supabase.from('user_paths')
      .select('path_order,revision').eq('id', id).eq('user_id', req.user.id).maybeSingle();
    if (readError) throw readError;
    if (!previous) throw new ApiError(404, 'NOT_FOUND', 'Path not found.');
    if (previous.revision !== req.body.revision) throw new ApiError(409, 'PATH_CONFLICT', 'This path changed in another tab. Reload and review your proposed order.');
    const updates: Record<string, unknown> = {};

    for (const field of PATH_FIELDS) {
      if (field in req.body) updates[field] = req.body[field];
    }
    if (Array.isArray(req.body.path_order)) {
      updates.path_order = req.body.path_order.filter((v: unknown): v is string => typeof v === 'string');
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ success: false, error: 'No updatable fields provided' });
    }
    // Existing unavailable steps remain movable; only newly introduced references need approval.
    if (updates.path_order) await requireApprovedResources((updates.path_order as string[]).filter(id => !(previous.path_order ?? []).includes(id)));

    const { data, error } = await supabase
      .from('user_paths')
      .update(updates)
      .eq('id', id)
      .eq('user_id', req.user.id)
      .eq('revision', req.body.revision)
      .select()
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new ApiError(409, 'PATH_CONFLICT', 'This path changed while saving. Reload and review your proposed order.');
    res.status(200).json({ success: true, data });
  }),

  remove: catchAsync<AuthenticatedRequest>(async (req, res) => {
    const { id } = req.params;
    const revision = typeof req.query.revision === 'string' && /^(0|[1-9]\d*)$/.test(req.query.revision) ? Number(req.query.revision) : NaN;
    if (!Number.isSafeInteger(revision) || revision > 2147483646) throw new ApiError(400, 'VALIDATION_ERROR', 'A valid path revision is required.');
    const { data, error } = await supabase
      .from('user_paths')
      .delete()
      .eq('id', id)
      .eq('user_id', req.user.id)
      .eq('revision', revision)
      .select('id');

    if (error) throw error;
    if (!data || data.length === 0) {
      throw new ApiError(409, 'PATH_CONFLICT', 'The path changed or was removed. Reload before deleting.');
    }
    res.status(200).json({ success: true });
  }),
};
