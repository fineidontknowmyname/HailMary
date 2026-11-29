import { randomUUID } from 'node:crypto';
import { supabase } from '../lib/supabase';
import { requireApprovedResources } from '../lib/resourceReferences';
import { ApiError, catchAsync } from '../middleware/errorHandler';
import { validateUpload } from '../middleware/validation';
import { validateUploadFile } from '../lib/uploadValidation';
import type { AuthenticatedRequest } from '../types/express';

export const uploadResource = catchAsync<AuthenticatedRequest>(async (req, res) => {
  const { title } = validateUpload(req.body);
  const { file, ext } = validateUploadFile(req.file);
  const filePath = `uploads/${req.user.id}/${randomUUID()}${ext}`;
  const bucket = supabase.storage.from('resources');
  const { error: uploadError } = await bucket.upload(filePath, file.buffer, { contentType: file.mimetype });
  if (uploadError) throw uploadError;
  const { data: publicUrlData } = bucket.getPublicUrl(filePath);
  const { data, error } = await supabase.from('resources').insert({
    title, status: 'pending', submitted_by: req.user.id,
    link: publicUrlData.publicUrl, type: 'doc',
    file_url: publicUrlData.publicUrl, file_path: filePath, content_type: file.mimetype,
  }).select().single();
  if (error) {
    try {
      const { error: cleanupError } = await bucket.remove([filePath]);
      if (cleanupError) console.error('UPLOAD_CLEANUP_FAILED', { filePath, code: cleanupError.name });
    } catch { console.error('UPLOAD_CLEANUP_FAILED', { filePath }); }
    throw error;
  }
  res.status(201).json({ success: true, data });
});

export const contributeResource = catchAsync<AuthenticatedRequest>(async (req, res) => {
  const { title, link, type, description } = req.body;
  const { error } = await supabase.from('resources').insert({ title, link, type, description, status: 'pending', submitted_by: req.user.id });
  if (error) throw error;
  res.status(201).json({ success: true, data: null });
});

export const reportResource = catchAsync<AuthenticatedRequest>(async (req, res) => {
  const { resource_id, request_id, reason, details = '' } = req.body;
  const reports = () => supabase.from('resource_link_reports');
  const saved = await reports().select('id, resource_id, reason, details').eq('reporter_id', req.user.id).eq('request_id', request_id).maybeSingle();
  if (saved.error) throw saved.error;
  const replay = (row: { id: string; resource_id: string; reason: string; details: string }) => {
    if (row.resource_id.toLowerCase() !== resource_id.toLowerCase() || row.reason !== reason || row.details !== details) throw new ApiError(409, 'REPORT_CONFLICT', 'This report request was already used. Start a new report for different details.');
    res.json({ success: true, data: { id: row.id, status: 'received' } });
  };
  if (saved.data) { replay(saved.data); return; }
  await requireApprovedResources([resource_id]);
  const result = await reports().upsert({ resource_id, request_id, reason, details, reporter_id: req.user.id }, { onConflict: 'reporter_id,request_id', ignoreDuplicates: true }).select('id, resource_id, reason, details').maybeSingle();
  if (result.error) throw result.error;
  if (result.data) { replay(result.data); return; }
  const existing = await reports().select('id, resource_id, reason, details').eq('reporter_id', req.user.id).eq('request_id', request_id).single();
  if (existing.error) throw existing.error;
  replay(existing.data);
});
