export type AuthMode = 'login' | 'signup' | 'reset';
const destinationKey = 'hailmary-auth-destination';
const recoveryKey = 'hailmary-password-recovery';

export function safeDestination(value: unknown): string {
  if (typeof value !== 'string' || value.length > 2048 || !value.startsWith('/') || value.startsWith('//') || /[\\\r\n]/.test(value)) return '/';
  try {
    const url = new URL(value, window.location.origin);
    const pathname = decodeURIComponent(url.pathname);
    if (url.origin !== window.location.origin || pathname.startsWith('//') || pathname.includes('\\') || /^\/(auth(?:\/|$)|update-password(?:\/|$))/.test(pathname)) return '/';
    return url.pathname + url.search + url.hash;
  } catch { return '/'; }
}
export function rememberDestination(value: string) {
  const path = safeDestination(value);
  try { sessionStorage.setItem(destinationKey, JSON.stringify({ path, expires: Date.now() + 1800000 })); } catch { return path; }
  return path;
}
export function savedDestination() {
  try {
    const value = JSON.parse(sessionStorage.getItem(destinationKey) || 'null');
    return value?.expires > Date.now() ? safeDestination(value.path) : '/';
  } catch { return '/'; }
}
export function clearDestination() { try { sessionStorage.removeItem(destinationKey); } catch { return; } }
export function requestAuth(mode: AuthMode = 'login', destination = window.location.pathname + window.location.search + window.location.hash) {
  const returnTo = rememberDestination(destination);
  window.dispatchEvent(new CustomEvent('open-auth-modal', { detail: { mode, returnTo } }));
}
export function authRedirect(destination: string) {
  return `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeDestination(destination))}`;
}
export function setRecoveryOwner(owner: string | null) {
  try {
    if (owner) sessionStorage.setItem(recoveryKey, JSON.stringify({ owner, expires: Date.now() + 3600000 }));
    else sessionStorage.removeItem(recoveryKey);
  } catch { return; }
}
export function hasRecoveryOwner(owner: string | undefined) {
  try { const value = JSON.parse(sessionStorage.getItem(recoveryKey) || 'null'); return !!owner && value?.owner === owner && value.expires > Date.now(); } catch { return false; }
}
export function captureAuthLink() {
  const url = new URL(window.location.href);
  const fragment = new URLSearchParams(url.hash.slice(1));
  return {
    failed: url.searchParams.has('error') || fragment.has('error') || url.searchParams.has('error_code') || fragment.has('error_code'),
    hasCredentials: fragment.has('access_token') && fragment.has('refresh_token'),
    recovery: fragment.get('type') === 'recovery',
    destination: safeDestination(url.searchParams.get('next')),
  };
}
export const initialAuthLink = captureAuthLink();

export function boundedAuth<T>(task: PromiseLike<T>, timeoutMs = 20000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Authentication timed out. Check your sign-in status before retrying.')), timeoutMs);
    Promise.resolve(task).then(value => { clearTimeout(timer); resolve(value); }, error => { clearTimeout(timer); reject(error); });
  });
}
