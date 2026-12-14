import { Router, type Request, type Response, type NextFunction } from 'express';
import multer from 'multer';
import path from 'path';
import { uploadResource, contributeResource, reportResource } from '../controllers/resource.controller';
import { requireAuth } from '../middleware/auth';
import { createUserRateLimit } from '../middleware/aiRateLimit';
import { ApiError } from '../middleware/errorHandler';
import { MAX_UPLOAD_BYTES, ALLOWED_TYPES } from '../lib/uploadValidation';

const router = Router();
const contributeRateLimit = createUserRateLimit('contribute-rate', 10, 60 * 60);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1, fields: 1, fieldSize: 1000, parts: 3 },
  fileFilter: (_req, file, cb) => {
    const allowedExts = ALLOWED_TYPES[file.mimetype];
    const ext = path.extname(file.originalname).toLowerCase();

    if (!allowedExts || !allowedExts.includes(ext)) {
      cb(new Error('Unsupported file type. Allowed: PDF, PNG, JPEG, WEBP, GIF, TXT.'));
      return;
    }
    cb(null, true);
  },
});

function handleUpload(req: Request, res: Response, next: NextFunction) {
  if (!req.is('multipart/form-data')) return next(new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Upload a multipart form with title and file.'));
  upload.single('file')(req, res, (err: unknown) => {
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      next(new ApiError(413, 'PAYLOAD_TOO_LARGE', 'File exceeds the 10MB size limit.'));
      return;
    }
    if (err) {
      next(new ApiError(400, 'INVALID_UPLOAD', 'Use one allowed file and a title within the upload limits.'));
      return;
    }
    next();
  });
}

router.post('/upload', requireAuth, createUserRateLimit('resource-upload-rate', 10, 60 * 60), handleUpload, uploadResource);
router.post('/report', requireAuth, createUserRateLimit('resource-report-rate', 10, 60 * 60), reportResource);
router.post('/contribute', requireAuth, contributeRateLimit, contributeResource);

export default router;
