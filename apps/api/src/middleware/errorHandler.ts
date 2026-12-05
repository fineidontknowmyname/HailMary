import { Request, Response, NextFunction } from 'express';

type AsyncHandler<Req extends Request = Request> = (
  req: Req,
  res: Response,
  next: NextFunction
) => Promise<unknown>;

export const catchAsync = <Req extends Request = Request>(fn: AsyncHandler<Req>) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req as Req, res, next)).catch(next);
  };
};

export class ApiError extends Error {
  constructor(public statusCode: number, public code: string, message: string, public details?: Record<string, string>) {
    super(message);
  }
}

export const globalErrorHandler = (err: Error & { status?: number; code?: string; type?: string }, req: Request, res: Response, _next: NextFunction) => {
  if (['42703', '42P01', '42883', 'PGRST202', 'PGRST204', 'PGRST205'].includes(err.code ?? '')) {
    console.error(`[SCHEMA_MIGRATION_REQUIRED] ${req.method} ${req.path}`, err.code);
    res.status(503).json({ success: false, error: 'This feature needs a database update. Contact the administrator.', code: 'SCHEMA_MIGRATION_REQUIRED' });
    return;
  }
  if (err instanceof ApiError) {
    res.status(err.statusCode).json({ success: false, error: err.message, code: err.code, ...(err.details ? { details: err.details } : {}) });
    return;
  }
  if (err.type === 'entity.parse.failed' || err instanceof URIError) {
    res.status(400).json({ success: false, error: 'Malformed request.', code: 'INVALID_REQUEST' });
    return;
  }
  if (err.type === 'entity.too.large') {
    res.status(413).json({ success: false, error: 'Request exceeds the size limit.', code: 'PAYLOAD_TOO_LARGE' });
    return;
  }
  if (err.code === '23505') {
    res.status(409).json({ success: false, error: 'A record with this unique value already exists.', code: 'CONFLICT' });
    return;
  }
  if (err.code === '23503') {
    res.status(400).json({ success: false, error: 'A referenced record is unavailable.', code: 'INVALID_REFERENCE' });
    return;
  }
  if (err.code === '42501') {
    res.status(403).json({ success: false, error: 'This operation is not permitted.', code: 'FORBIDDEN' });
    return;
  }
  if (err.code === 'PGRST116') {
    res.status(404).json({ success: false, error: 'Record not found.', code: 'NOT_FOUND' });
    return;
  }
  console.error(`[ERROR] ${req.method} ${req.path}`, err.code ?? err.name ?? 'UNKNOWN');
  res.status(500).json({ success: false, error: 'The request could not be completed. Please try again.', code: 'INTERNAL_ERROR' });
};
