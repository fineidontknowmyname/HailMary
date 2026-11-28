import { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../auth/authStore';
import { authRedirect, boundedAuth, clearDestination, rememberDestination, safeDestination, type AuthMode } from '../auth/authFlow';
import { useModalFocusTrap } from '../hooks/useModalFocusTrap';
import { StatusMessage } from './ui/StatusMessage';
import { AuthPasswordField } from './ui/AuthPasswordField';

interface SignInModalProps { isOpen: boolean; onClose: () => void; initialMode?: AuthMode; returnTo?: string; }
export function SignInModal({ isOpen, onClose, initialMode = 'login', returnTo = '/' }: SignInModalProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const signIn = useAuthStore(state => state.signIn);
  const signUp = useAuthStore(state => state.signUp);
  const navigate = useNavigate();
  const attempt = useRef(0);
  const busy = useRef(false);
  const modalRef = useModalFocusTrap<HTMLDivElement>(isOpen);
  const invalidate = useCallback(() => { attempt.current++; }, []);
  useEffect(() => {
    invalidate(); busy.current = false;
    setMode(initialMode); setError(null); setSuccess(null); setLoading(false); setPassword('');
    return invalidate;
  }, [isOpen, initialMode, invalidate]);
  const handleClose = useCallback(() => { if (!busy.current) onClose(); }, [onClose]);
  useEffect(() => {
    if (!isOpen) return;
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') handleClose(); };
    window.addEventListener('keydown', escape); return () => window.removeEventListener('keydown', escape);
  }, [isOpen, handleClose]);
  function changeMode(next: AuthMode) { if (busy.current) return; setMode(next); setPassword(''); setError(null); setSuccess(null); }
  function complete() { clearDestination(); onClose(); navigate(safeDestination(returnTo), { replace: true }); }
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy.current || !email.trim() || (mode !== 'reset' && !password)) return;
    if (mode === 'signup' && password.length < 8) { setError('Use at least 8 characters.'); return; }
    busy.current = true; setLoading(true); setError(null); setSuccess(null);
    const current = ++attempt.current;
    rememberDestination(returnTo);
    try {
      if (mode === 'reset') {
        const result = await boundedAuth(supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/auth/recovery` }));
        if (current !== attempt.current) return;
        if (result.error && result.error.status !== 400 && result.error.status !== 422) throw result.error;
        setSuccess('If an account can receive a reset email, a link will arrive shortly. Check your inbox and spam folder.');
      } else if (mode === 'signup') {
        const result = await signUp(email.trim(), password);
        if (current !== attempt.current) return;
        if (result.error) setError(result.error);
        else if (result.signedIn) complete();
        else { setSuccess('If confirmation is required, check your email for a link, then sign in.'); setPassword(''); }
      } else {
        const result = await signIn(email.trim(), password);
        if (current !== attempt.current) return;
        if (result.error) setError(result.error); else complete();
      }
    } catch (failure) {
      if (current === attempt.current) setError(failure instanceof Error ? failure.message : 'Authentication is unavailable. Please try again.');
    } finally { if (current === attempt.current) { busy.current = false; setLoading(false); } }
  }
  async function google() {
    if (busy.current) return;
    busy.current = true; setLoading(true); setError(null); setSuccess(null);
    const current = ++attempt.current;
    rememberDestination(returnTo);
    try {
      const { data, error } = await boundedAuth(supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: authRedirect(returnTo), skipBrowserRedirect: true } }));
      if (current !== attempt.current) return;
      if (error) throw error;
      if (!data.url) throw new Error('Google sign-in is unavailable. Please try again.');
      window.location.assign(data.url);
    } catch (failure) { if (current === attempt.current) setError(failure instanceof Error ? failure.message : 'Google sign-in could not start.'); }
    finally { if (current === attempt.current) { busy.current = false; setLoading(false); } }
  }
  if (!isOpen) return null;
  const signup = mode === 'signup';
  return <div className="reference-modal-backdrop" onClick={event => { if (event.target === event.currentTarget) handleClose(); }}>
    <div ref={modalRef} role="dialog" aria-modal="true" aria-labelledby="auth-modal-title" tabIndex={-1} className="reference-modal-drawer reference-auth-drawer p-6 sm:p-8">
      <button type="button" onClick={handleClose} disabled={loading} aria-label="Close sign-in dialog" className="icon-btn self-end"><X size={20} /></button>
      <div className="flex flex-wrap gap-3 mb-6">
        <button type="button" aria-pressed={mode === 'login'} disabled={loading} onClick={() => changeMode('login')} className="reference-outline p-3">Sign in</button>
        <button type="button" aria-pressed={signup} disabled={loading} onClick={() => changeMode('signup')} className="reference-outline p-3">Create account</button>
      </div>
      <h2 id="auth-modal-title" className="text-2xl font-bold mb-3">{signup ? 'Create your account' : mode === 'reset' ? 'Reset your password' : 'Sign in to HailMary'}</h2>
      <p className="text-sm mb-5">{mode === 'reset' ? 'Enter your account email to request a password reset link.' : 'Save your learning progress and continue where you left off.'}</p>
      {error && <StatusMessage tone="error" message={error} />}
      {success && <StatusMessage tone="success" message={success} />}
      <form onSubmit={submit} className="space-y-5" aria-busy={loading}>
        <div className="auth-field">
          <label htmlFor="auth-email" className="reference-label block mb-2">Email</label>
          <div className="auth-field-control"><Mail size={16} className="auth-field-icon" aria-hidden="true" />
            <input id="auth-email" type="email" inputMode="email" autoCapitalize="none" spellCheck={false} autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} disabled={loading} className="reference-input" placeholder="you@example.com" />
          </div>
        </div>
        {mode !== 'reset' && <AuthPasswordField id="auth-password" label="Password" value={password} onChange={setPassword} autoComplete={signup ? 'new-password' : 'current-password'} minLength={signup ? 8 : 1} disabled={loading} />}
        {signup && <p className="text-sm">Use at least 8 characters. The authentication provider may require a stronger password.</p>}
        <button type="submit" disabled={loading} className="reference-primary w-full p-3">{loading ? 'Please wait...' : mode === 'reset' ? 'Send reset link' : signup ? 'Create account' : 'Sign in'}</button>
      </form>
      {mode === 'login' && <button type="button" onClick={() => changeMode('reset')} disabled={loading} className="underline text-sm my-5">Forgot password?</button>}
      {mode !== 'reset' && <button type="button" disabled={loading} onClick={google} className="reference-outline w-full p-3 my-5">Continue with Google</button>}
      {mode === 'reset' && <button type="button" onClick={() => changeMode('login')} disabled={loading} className="underline text-sm my-5">Return to sign in</button>}
      <p className="text-sm mt-5">{mode === 'reset' ? 'Read our ' : signup ? 'By creating an account, including through Google, you agree to the ' : 'Google sign-in may create an account. Creating an account means you agree to the '}<Link to="/legal/terms" target="_blank" rel="noopener noreferrer" className="underline">Terms of Service</Link>{mode === 'reset' ? ' and ' : ' and acknowledge the '}<Link to="/legal/privacy" target="_blank" rel="noopener noreferrer" className="underline">Privacy Notice</Link>. Links open in a new tab.</p>
    </div>
  </div>;
}
