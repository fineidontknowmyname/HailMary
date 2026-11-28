import { randomUUID } from 'node:crypto';
import { supabase } from '../lib/supabase';
import { catchAsync } from '../middleware/errorHandler';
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
