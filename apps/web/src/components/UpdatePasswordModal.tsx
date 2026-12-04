import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../auth/useAuth';
import { boundedAuth, clearDestination } from '../auth/authFlow';
import { useModalFocusTrap } from '../hooks/useModalFocusTrap';
import { StatusMessage } from './ui/StatusMessage';
import { AuthPasswordField } from './ui/AuthPasswordField';

export default function UpdatePasswordModal() {
  const { signOut, setPasswordRecoveryPending, user } = useAuth();
  const navigate = useNavigate();
  const ref = useModalFocusTrap<HTMLDivElement>();
  const active = useRef(true);
  const busy = useRef(false);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [updated, setUpdated] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mismatch = confirm.length > 0 && password !== confirm;
  async function finish() {
    if (busy.current) return;
    busy.current = true; setLoading(true); setError(null);
    try {
      await signOut();
      setPasswordRecoveryPending(false); clearDestination();
      navigate('/auth/sign-in', { replace: true });
    } catch { if (active.current) setError('Could not end the recovery sign-in. Try returning to sign in again.'); }
    finally { busy.current = false; if (active.current) setLoading(false); }
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy.current || updated) return;
    if (!user) { setError('This recovery link is no longer valid. Request another reset link.'); return; }
    if (password.length < 8 || password !== confirm) { setError('Use at least 8 characters and make both passwords match.'); return; }
    busy.current = true; setLoading(true); setError(null);
    try {
      const { error } = await boundedAuth(supabase.auth.updateUser({ password }));
      if (error) throw error;
      if (active.current) { setUpdated(true); setPassword(''); setConfirm(''); }
    } catch (failure) { if (active.current) setError(failure instanceof Error ? failure.message : 'The link may have expired. Request another reset link if retrying fails.'); }
    finally { busy.current = false; if (active.current) setLoading(false); }
  }
  return <div className="reference-modal-backdrop"><div ref={ref} role="dialog" aria-modal="true" aria-labelledby="update-password-title" tabIndex={-1} className="reference-modal-drawer p-6 sm:p-8">
    <h1 id="update-password-title" className="text-2xl font-bold mb-4">{updated ? 'Password updated' : 'Set a new password'}</h1>
    {error && <StatusMessage tone="error" message={error} />}
    {updated ? <StatusMessage tone="success" message="Your password was updated. Return to sign in with your new password." /> : <form onSubmit={submit} className="space-y-5" aria-busy={loading}>
      <p className="text-sm">Use at least 8 characters. Your provider may require a stronger password.</p>
      <AuthPasswordField id="new-password" label="New password" value={password} onChange={setPassword} disabled={loading} />
      <AuthPasswordField id="confirm-password" label="Confirm new password" value={confirm} onChange={setConfirm} error={mismatch ? 'Passwords do not match.' : undefined} disabled={loading} />
      <button type="submit" className="reference-primary w-full p-3" disabled={loading || mismatch || password.length < 8 || !confirm}>{loading ? 'Updating...' : 'Update password'}</button>
    </form>}
    <button type="button" className="reference-outline p-3 mt-6" disabled={loading} onClick={finish}>{loading && updated ? 'Signing out...' : updated ? 'Return to sign in' : 'Cancel recovery and return to sign in'}</button>
  </div></div>;
}
