import { supabase } from './supabase';

const API_URL = import.meta.env.VITE_API_BASE_URL;

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: Record<string, string>;

  constructor(message: string, status: number, code?: string, details?: Record<string, string>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function fetchWithAuth<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const { data: { session } } = await supabase.auth.getSession();

  const headers = new Headers(options.headers);

  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (session?.access_token) {
    headers.set('Authorization', `Bearer ${session.access_token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers,
    });
  } catch (networkError) {
    throw new ApiError(networkError instanceof Error ? networkError.message : 'Network request failed', 0);
  }

  if (response.status === 204) return null as T;
  let data;
  try { data = await response.json(); } catch {
    throw new ApiError('The server returned an invalid response. Please try again.', response.status, 'INVALID_RESPONSE');
  }

  if (!response.ok || data?.success !== true) {
    const details = data?.details && typeof data.details === 'object' ? data.details as Record<string, string> : undefined;
    const fields = details ? Object.entries(details).slice(0, 3).map(([key, value]) => `${key}: ${value}`).join(' ') : '';
    throw new ApiError(fields || data?.error || 'API request failed', response.status, data?.code, details);
  }

  return data.data !== undefined ? data.data : data;
}

export const api = {
  get: <T>(endpoint: string) => fetchWithAuth<T>(endpoint, { method: 'GET' }),
  post: <T>(endpoint: string, body?: unknown) => fetchWithAuth<T>(endpoint, { method: 'POST', body: body ? JSON.stringify(body) : undefined }),
  put: <T>(endpoint: string, body: unknown) => fetchWithAuth<T>(endpoint, { method: 'PUT', body: JSON.stringify(body) }),
  delete: <T>(endpoint: string) => fetchWithAuth<T>(endpoint, { method: 'DELETE' }),
  upload: <T>(endpoint: string, form: FormData) => fetchWithAuth<T>(endpoint, { method: 'POST', body: form }),
};
