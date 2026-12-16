import { supabase } from './supabase';

const API_URL = import.meta.env.VITE_API_BASE_URL;
export interface ApiRequestOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  retry?: boolean;
  anonymous?: boolean;
}
interface ErrorMetadata { retryable?: boolean; outcomeUnknown?: boolean; retryAfterMs?: number; }
export class ApiError extends Error {
  status: number;
  code?: string;
  details?: Record<string, string>;
  retryable: boolean;
  outcomeUnknown: boolean;
  retryAfterMs?: number;
  constructor(message: string, status: number, code?: string, details?: Record<string, string>, metadata: ErrorMetadata = {}) {
    super(message);
    this.name = 'ApiError'; this.status = status; this.code = code; this.details = details;
    this.retryable = metadata.retryable ?? false; this.outcomeUnknown = metadata.outcomeUnknown ?? false; this.retryAfterMs = metadata.retryAfterMs;
  }
}
function bounded<T>(task: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const abort = () => { signal.removeEventListener('abort', abort); reject(new Error('REQUEST_ABORTED')); };
    if (signal.aborted) { task.catch(() => {}); abort(); return; }
    signal.addEventListener('abort', abort, { once: true });
    task.then(value => { signal.removeEventListener('abort', abort); resolve(value); }, error => { signal.removeEventListener('abort', abort); reject(error); });
  });
}
function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const abort = () => { clearTimeout(timer); signal.removeEventListener('abort', abort); reject(new Error('REQUEST_ABORTED')); };
    const timer = setTimeout(() => { signal.removeEventListener('abort', abort); resolve(); }, ms);
    if (signal.aborted) abort(); else signal.addEventListener('abort', abort, { once: true });
  });
}
function retryAfter(response: Response) {
  const value = response.headers.get('Retry-After');
  if (!value) return undefined;
  const numeric = Number(value);
  const ms = Number.isFinite(numeric) ? numeric * 1000 : Date.parse(value) - Date.now();
  return Number.isFinite(ms) && ms >= 0 ? Math.min(ms, 86400000) : undefined;
}
function httpFailure(response: Response, payload: Record<string, unknown> | null, write: boolean) {
  const status = response.status;
  const codes: Record<number, string> = { 401: 'AUTH_REQUIRED', 403: 'FORBIDDEN', 404: 'NOT_FOUND', 409: 'CONFLICT', 413: 'PAYLOAD_TOO_LARGE', 415: 'UNSUPPORTED_MEDIA_TYPE', 429: 'RATE_LIMITED' };
  const messages: Record<number, string> = { 401: 'Your sign-in has expired or is required. Sign in to continue; your input is still here.', 403: 'You do not have permission to do this.', 404: 'The requested record was not found.', 409: 'This request conflicts with saved state. Refresh the saved record before retrying.', 429: 'Too many requests. Wait before trying again.' };
  const details = payload?.details && typeof payload.details === 'object' && !Array.isArray(payload.details)
    ? Object.fromEntries(Object.entries(payload.details).filter(([, value]) => typeof value === 'string').slice(0, 100)) as Record<string, string> : undefined;
  const fieldMessage = details ? Object.entries(details).slice(0, 3).map(([key, value]) => `${key}: ${value}`).join(' ') : '';
  const aiUnavailable = payload?.code === 'AI_UNAVAILABLE';
  const unknown = write && !aiUnavailable && (status >= 500 || status === 408);
  const message = aiUnavailable ? 'AI feedback is temporarily unavailable. You can continue studying or try again later.'
    : payload?.code === 'SCHEMA_MIGRATION_REQUIRED' ? 'This feature needs a database update. Contact the administrator.' : status >= 500 ? 'The service is temporarily unavailable.' : status === 401 ? messages[401]
    : fieldMessage || (typeof payload?.error === 'string' ? payload.error.slice(0, 2000) : messages[status] || 'The request was rejected.');
  return new ApiError(message + (unknown ? ' It may already have been saved. Check saved state before retrying.' : ''), status,
    status === 401 ? 'AUTH_REQUIRED' : typeof payload?.code === 'string' ? payload.code : codes[status] || (status >= 500 ? 'SERVER_ERROR' : 'REQUEST_REJECTED'), details,
    { retryable: [408, 429, 500, 502, 503, 504].includes(status), outcomeUnknown: unknown, retryAfterMs: retryAfter(response) });
}
async function fetchWithAuth<T>(endpoint: string, init: RequestInit, options: ApiRequestOptions = {}, image = false): Promise<T> {
  const controller = new AbortController();
  const write = init.method !== 'GET';
  const requested = options.timeoutMs ?? 30000;
  const timeoutMs = Number.isFinite(requested) ? Math.max(1, Math.min(requested, 120000)) : 30000;
  const deadline = Date.now() + timeoutMs;
  let timedOut = false;
  let dispatched = false;
  let ownerId: string | null = null;
  const abortExternal = () => controller.abort();
  if (options.signal?.aborted) controller.abort();
  options.signal?.addEventListener('abort', abortExternal, { once: true });
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
  const cancellation = () => new ApiError(timedOut ? 'The request timed out.' : 'The request was cancelled.', 0, timedOut ? 'TIMEOUT' : 'CANCELLED', undefined,
    { retryable: timedOut, outcomeUnknown: write && dispatched });
  try {
    if (controller.signal.aborted) throw cancellation();
    // Public portfolio requests must work without a browser session and must never send a bearer token.
    const auth = options.anonymous && !write ? null : await bounded(supabase.auth.getSession(), controller.signal);
    if (auth?.error) throw new ApiError('Your sign-in could not be checked. Try again.', 0, 'AUTH_UNAVAILABLE', undefined, { retryable: true });
    const session = auth?.data.session;
    ownerId = session?.user?.id ?? null;
    const headers = new Headers(init.headers);
    if (!(init.body instanceof FormData) && init.body != null && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    if (session?.access_token) headers.set('Authorization', `Bearer ${session.access_token}`);
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        if (controller.signal.aborted) throw cancellation();
        dispatched = true;
        const response = await bounded(fetch(`${API_URL}${endpoint}`, { ...init, headers, signal: controller.signal, cache: 'no-store' }), controller.signal);
        if (image && response.ok) {
          if (response.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'image/webp') {
            throw new ApiError('The server returned an invalid portfolio photo.', 502, 'INVALID_RESPONSE');
          }
          return await bounded(response.blob(), controller.signal) as T;
        }
        if (response.status === 204 || response.status === 205) return null as T;
        const body = await bounded(response.text(), controller.signal);
        let payload: Record<string, unknown> | null = null;
        try { const parsed = JSON.parse(body); if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) payload = parsed; } catch { payload = null; }
        if (!response.ok) throw httpFailure(response, payload, write);
        if (!body.trim() || payload?.success !== true || !Object.prototype.hasOwnProperty.call(payload, 'data')) {
          throw new ApiError(body.trim() ? 'The server returned an invalid response.' : 'The server returned an empty response.', response.status,
            body.trim() ? 'INVALID_RESPONSE' : 'EMPTY_RESPONSE', undefined, { outcomeUnknown: write });
        }
        return payload.data as T;
      } catch (failure) {
        if (controller.signal.aborted) throw cancellation();
        const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
        const error = failure instanceof ApiError ? failure : new ApiError(offline ? 'You appear to be offline. Reconnect and try again.' : 'The service could not be reached.', 0,
          offline ? 'OFFLINE' : 'NETWORK_ERROR', undefined, { retryable: true, outcomeUnknown: write && dispatched });
        const delay = error.retryAfterMs ?? 300;
        const canRetry = !write && options.retry !== false && attempt === 0 && error.retryable && !offline && delay <= 2000 && Date.now() + delay < deadline;
        if (canRetry) { await wait(delay, controller.signal); continue; }
        throw error;
      }
    }
    throw new ApiError('The request could not be completed.', 0, 'NETWORK_ERROR');
  } catch (failure) {
    const error = controller.signal.aborted ? cancellation() : failure instanceof ApiError ? failure
      : new ApiError('Your request could not be prepared. Please try again.', 0, 'AUTH_UNAVAILABLE', undefined, { retryable: true });
    if (error.outcomeUnknown && !error.message.includes('saved')) error.message += ' It may already have been saved. Check saved state before retrying.';
    if (error.status === 401 && !options.anonymous && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('hailmary-auth-required', { detail: { ownerId } }));
    throw error;
  } finally {
    clearTimeout(timer); options.signal?.removeEventListener('abort', abortExternal);
  }
}
export const api = {
  get: <T>(endpoint: string, options?: ApiRequestOptions) => fetchWithAuth<T>(endpoint, { method: 'GET' }, options),
  getWebp: (endpoint: string, options?: ApiRequestOptions) => fetchWithAuth<Blob>(endpoint, { method: 'GET' }, options, true),
  getPublic: <T>(endpoint: string, options?: ApiRequestOptions) => fetchWithAuth<T>(endpoint, { method: 'GET' }, { ...options, anonymous: true }),
  post: <T>(endpoint: string, body?: unknown, options?: ApiRequestOptions) => fetchWithAuth<T>(endpoint, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) }, options),
  put: <T>(endpoint: string, body: unknown, options?: ApiRequestOptions) => fetchWithAuth<T>(endpoint, { method: 'PUT', body: JSON.stringify(body) }, options),
  delete: <T>(endpoint: string, options?: ApiRequestOptions) => fetchWithAuth<T>(endpoint, { method: 'DELETE' }, options),
  upload: <T>(endpoint: string, form: FormData, options?: ApiRequestOptions) => fetchWithAuth<T>(endpoint, { method: 'POST', body: form }, { timeoutMs: 60000, ...options }),
};
