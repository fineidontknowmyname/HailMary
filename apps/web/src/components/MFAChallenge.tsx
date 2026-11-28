import React, { useState, useRef } from 'react';
import { boundedAuth } from '../auth/authFlow';
import { supabase } from '../lib/supabase';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../auth/useAuth';
import { useAppTheme } from '../lib/ThemeProvider';
import { useModalFocusTrap } from '../hooks/useModalFocusTrap';
import { StatusMessage } from './ui/StatusMessage';

interface Props {
  onSuccess: () => void;
}

export function MFAChallenge({ onSuccess }: Props) {
  const { session, signOut } = useAuth();
  const { theme } = useAppTheme();
  const modalRef = useModalFocusTrap<HTMLDivElement>();
  const busy = useRef(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy.current) return;
    setError(null);

    if (code.length !== 6) {
      setError('Please enter a valid 6-digit code.');
      return;
    }

    try {
      busy.current = true; setLoading(true);

      const factors = session?.user?.factors || [];
      const totpFactor = factors.find(f => f.factor_type === 'totp' && f.status === 'verified');

      if (!totpFactor) {
        throw new Error('No verified TOTP factor found for this user.');
      }

      const { data: challengeData, error: challengeError } = await boundedAuth(supabase.auth.mfa.challenge({
        factorId: totpFactor.id,
      }));

      if (challengeError) {
        throw challengeError;
      }

      const { error: verifyError } = await boundedAuth(supabase.auth.mfa.verify({
        factorId: totpFactor.id,
        challengeId: challengeData.id,
        code,
      }));

      if (verifyError) {
        throw verifyError;
      }

      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid code. Please try again.');
    } finally {
      busy.current = false; setLoading(false);
    }
  };

  return (
    <div className="reference-modal-backdrop">
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="mfa-modal-title"
        tabIndex={-1}
        className="reference-modal-drawer"
        style={{ background: theme.bgPanel, borderColor: theme.cardBorder, boxShadow: theme.shadowPanel }}
      >
        <div className="text-center mb-6">
          <div
            className="mx-auto flex h-12 w-12 items-center justify-center rounded-full mb-4"
            style={{ background: theme.accentSoftBg }}
          >
            <svg
              className="h-6 w-6"
              style={{ color: theme.accentText }}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 11c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09A13.916 13.916 0 008 11a4 4 0 118 0c0 1.017-.07 2.019-.203 3m-2.118 6.844A21.88 21.88 0 0015.171 17m3.839 1.132c.645-2.266.99-4.659.99-7.132A8 8 0 008 4.07M3 15.364c.64-1.319 1-2.8 1-4.364 0-1.457.39-2.823 1.07-4"
              />
            </svg>
          </div>
          <h2 id="mfa-modal-title" className="text-xl font-bold mb-2" style={{ color: theme.heading }}>Two-Factor Authentication</h2>
          <p className="text-sm" style={{ color: theme.muted }}>
            Please enter the 6-digit code from your authenticator app to continue.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label htmlFor="mfa-code" className="reference-label">[ AUTHENTICATION CODE ]</label>
            <input
              id="mfa-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              required
              disabled={loading}
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              placeholder="000000"
              className="reference-input w-full px-4 py-4 text-center text-2xl tracking-[0.5em] font-mono"
              style={{ background: theme.inputBg, border: `1px solid ${theme.inputBorder}`, color: theme.heading }}
              autoFocus
            />
          </div>

          {error && <StatusMessage tone="error" message={error} />}

          <button
            type="submit"
            disabled={loading || code.length !== 6}
            className="reference-primary w-full flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                Verifying...
              </>
            ) : (
              'Verify Code'
            )}
          </button>
        </form>
        <button type="button" className="reference-outline w-full p-3 mt-4" disabled={loading} onClick={async () => { setLoading(true); try { await signOut(); } catch { setError('Could not sign out. Please try again.'); } finally { setLoading(false); } }}>Sign out</button>
      </div>
    </div>
  );
}
