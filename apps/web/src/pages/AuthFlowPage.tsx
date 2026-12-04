import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuthStore } from '../auth/authStore';
import { initialAuthLink, safeDestination, savedDestination } from '../auth/authFlow';
import { SignInModal } from '../components/SignInModal';
import UpdatePasswordModal from '../components/UpdatePasswordModal';
import { StatusMessage } from '../components/ui/StatusMessage';
import { RequestState } from '../components/ui/RequestState';

export default function AuthFlowPage({ kind }: { kind: 'callback' | 'recovery' | 'login' }) {
  const callbackComplete = useAuthStore(state => state.callbackComplete);
  const initialized = useAuthStore(state => state.initialized);
  const initializationError = useAuthStore(state => state.initializationError);
  const user = useAuthStore(state => state.user);
  const recovery = useAuthStore(state => state.passwordRecoveryPending);
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [settled, setSettled] = useState(false);
  useEffect(() => { const timer = setTimeout(() => setSettled(true), 600); return () => clearTimeout(timer); }, []);
  const destination = safeDestination(params.get('next') || initialAuthLink.destination || savedDestination());
  useEffect(() => {
    if (kind !== 'callback' || !initialized || initializationError || initialAuthLink.failed) return;
    if (recovery) navigate('/auth/recovery', { replace: true });
    else if (user && callbackComplete && initialAuthLink.hasCredentials && !initialAuthLink.recovery && settled) navigate(destination, { replace: true });
  }, [kind, initialized, initializationError, recovery, user, callbackComplete, destination, navigate, settled]);
  if (kind === 'login' && recovery && user) return <UpdatePasswordModal />;
  if (kind === 'login') return <SignInModal isOpen initialMode={params.get('mode') === 'reset' ? 'reset' : 'login'} returnTo={safeDestination(params.get('next') || savedDestination())} onClose={() => navigate(savedDestination(), { replace: true })} />;
  if (!initialized || !settled) return <RequestState loading />;
  if (kind === 'recovery' && recovery && user && !initialAuthLink.failed) return <UpdatePasswordModal />;
  if (kind === 'callback' && user && callbackComplete && initialAuthLink.hasCredentials && !initializationError && !initialAuthLink.failed && !initialAuthLink.recovery) return <RequestState loading />;
  return <section className="reference-panel max-w-xl mx-auto p-8 my-8">
    <h1 className="text-2xl font-bold mb-4">{kind === 'recovery' ? 'Recovery link unavailable' : 'Sign-in link unavailable'}</h1>
    <StatusMessage tone="error" message={initializationError || 'This link may be expired, invalid, already used, or opened in a different browser. Request a new link or sign in again.'} />
    <div className="flex flex-wrap gap-4 mt-5"><Link className="reference-primary p-3" to="/auth/sign-in?mode=reset">Request another reset link</Link><Link className="reference-outline p-3" to="/auth/sign-in">Sign in</Link><Link className="underline p-3" to="/">Home</Link></div>
  </section>;
}
