import path from 'node:path';
import { ApiError } from '../middleware/errorHandler';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const ALLOWED_TYPES: Record<string, string[]> = {
  'application/pdf': ['.pdf'], 'image/png': ['.png'], 'image/jpeg': ['.jpg', '.jpeg'],
  'image/webp': ['.webp'], 'image/gif': ['.gif'], 'text/plain': ['.txt'],
};
export function validateUploadFile(file: Express.Multer.File | undefined) {
  if (!file || !file.buffer.length) throw new ApiError(400, 'VALIDATION_ERROR', 'Select a nonempty file.');
  if (file.buffer.length > MAX_UPLOAD_BYTES) throw new ApiError(413, 'PAYLOAD_TOO_LARGE', 'File exceeds the 10MB size limit.');
  const ext = path.extname(file.originalname).toLowerCase();
  if (!ALLOWED_TYPES[file.mimetype]?.includes(ext)) throw new ApiError(400, 'INVALID_FILE_TYPE', 'File type and extension must match an allowed format.');
  const bytes = file.buffer;
  const starts = (signature: number[]) => signature.every((value, index) => bytes[index] === value);
  const valid = file.mimetype === 'application/pdf' ? bytes.subarray(0, 5).toString() === '%PDF-'
    : file.mimetype === 'image/png' ? starts([137, 80, 78, 71, 13, 10, 26, 10])
    : file.mimetype === 'image/jpeg' ? starts([255, 216, 255])
    : file.mimetype === 'image/gif' ? ['GIF87a', 'GIF89a'].includes(bytes.subarray(0, 6).toString())
    : file.mimetype === 'image/webp' ? bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP'
    : !bytes.includes(0) && Buffer.from(bytes.toString('utf8'), 'utf8').equals(bytes);
  if (!valid) throw new ApiError(400, 'INVALID_FILE_CONTENT', 'The file content does not match its declared format.');
  return { file, ext };
}
