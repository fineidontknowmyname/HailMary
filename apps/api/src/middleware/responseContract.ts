import type { RequestHandler } from 'express';

const codes: Record<number, string> = { 400: 'INVALID_REQUEST', 401: 'UNAUTHORIZED', 403: 'FORBIDDEN', 404: 'NOT_FOUND', 409: 'CONFLICT', 413: 'PAYLOAD_TOO_LARGE', 415: 'UNSUPPORTED_MEDIA_TYPE', 429: 'RATE_LIMITED' };
export const responseContract: RequestHandler = (_req, res, next) => {
  const json = res.json.bind(res);
  res.json = body => {
    if (res.statusCode >= 400) {
      const error = res.statusCode >= 500 ? 'The request could not be completed. Please try again.' : typeof body?.error === 'string' ? body.error : 'The request was rejected.';
      return json({ success: false, error, code: body?.code ?? codes[res.statusCode] ?? 'INTERNAL_ERROR', ...(res.statusCode < 500 && body?.details ? { details: body.details } : {}) });
    }
    const { success: _success, data, ...rest } = body ?? {};
    return json({ success: true, data: data !== undefined ? data : Object.keys(rest).length ? rest : null, ...(data !== undefined && Object.keys(rest).length ? { meta: rest } : {}) });
  };
  next();
};
