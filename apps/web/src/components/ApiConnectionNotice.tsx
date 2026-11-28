import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { AuthGate } from './ui/AuthGate';

export function ApiConnectionNotice({ ownerId }: { ownerId: string | null }) {
  const [required, setRequired] = useState(false);
  useEffect(() => {
    const handle = (event: Event) => {
      const requestedOwner = (event as CustomEvent<{ ownerId: string | null }>).detail?.ownerId;
      if (requestedOwner == null || requestedOwner === ownerId) setRequired(true);
    };
    const { data: { subscription } } = supabase.auth.onAuthStateChange(event => { if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') setRequired(false); });
    window.addEventListener('hailmary-auth-required', handle);
    return () => { subscription.unsubscribe(); window.removeEventListener('hailmary-auth-required', handle); };
  }, [ownerId]);
  if (!required) return null;
  return <AuthGate title="Sign in to continue" description="Your sign-in is required or has expired. Your current input has been kept; sign in and retry the affected action." />;
}
