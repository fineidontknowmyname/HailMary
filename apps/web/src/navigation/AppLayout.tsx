import React, { useEffect, useState, useCallback } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Menu, Moon, Sun } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { ALL_NAV_ITEMS } from './navConfig';
import { useAuth } from '../auth/useAuth';
import { MFAChallenge } from '../components/MFAChallenge';
import { boundedAuth, requestAuth, rememberDestination, safeDestination, type AuthMode } from '../auth/authFlow';
import { SignInModal } from '../components/SignInModal';
import { supabase } from '../lib/supabase';
import { useAppTheme } from '../lib/ThemeProvider';
import { ApiConnectionNotice } from '../components/ApiConnectionNotice';
import { StatusMessage } from '../components/ui/StatusMessage';
import { SessionRecovery } from '../components/SessionRecovery';

interface AppLayoutProps {
  children: React.ReactNode;
}

const primaryNavigation = ['library', 'learn', 'learning-planner', 'mock-tests', 'engineering-career'];

export const AppLayout: React.FC<AppLayoutProps> = ({ children }) => {
  const { session, user } = useAuth();
  const { theme, mode, toggleMode } = useAppTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [checkedSession, setCheckedSession] = useState<typeof session>(null);
  const [mfaError, setMfaError] = useState<string | null>(null);
  const [mfaVersion, setMfaVersion] = useState(0);
  const hasVerifiedFactors = !!session?.user.factors?.some(factor => factor.status === 'verified');
  const [needsMFA, setNeedsMFA] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [returnTo, setReturnTo] = useState('/');
  const [showSignIn, setShowSignIn] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const openModal = useCallback((event: Event) => {
    const detail = (event as CustomEvent<{ mode?: AuthMode; returnTo?: string }>).detail;
    setAuthMode(detail?.mode === 'signup' || detail?.mode === 'reset' ? detail.mode : 'login');
    setReturnTo(rememberDestination(safeDestination(detail?.returnTo ?? window.location.pathname + window.location.search + window.location.hash)));
    setShowSignIn(true);
  }, []);
  const toggleSidebar = useCallback(() => setIsSidebarOpen(prev => !prev), []);

  useEffect(() => {
    window.addEventListener('open-auth-modal', openModal);
    window.addEventListener('toggle-sidebar', toggleSidebar);
    return () => {
      window.removeEventListener('open-auth-modal', openModal);
      window.removeEventListener('toggle-sidebar', toggleSidebar);
    };
  }, [openModal, toggleSidebar]);

  useEffect(() => {
    let active = true;
    async function check() {
      if (!session || !hasVerifiedFactors) { setNeedsMFA(false); setMfaError(null); setCheckedSession(session); return; }
      setMfaError(null);
      try {
        const { data, error } = await boundedAuth(supabase.auth.mfa.getAuthenticatorAssuranceLevel());
        if (error || !data) throw error || new Error('Unavailable');
        if (active) { setNeedsMFA(data.currentLevel !== 'aal2'); setCheckedSession(session); }
      } catch { if (active) setMfaError('Could not check two-factor authentication. Retry to continue.'); }
    }
    void check();
    return () => { active = false; };
  }, [session, hasVerifiedFactors, mfaVersion]);
  const blockForMFA = hasVerifiedFactors && (checkedSession !== session || needsMFA || !!mfaError);

  useEffect(() => {
    const searchShortcut = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.altKey || event.shiftKey ||
          !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k' ||
          blockForMFA || document.querySelector('[aria-modal="true"]')) return;
      event.preventDefault();
      const search = document.getElementById('resource-filter-search');
      if (search) {
        search.focus({ preventScroll: true });
        search.scrollIntoView({ block: 'center' });
      } else {
        navigate('/#resource-filter-search');
      }
    };
    window.addEventListener('keydown', searchShortcut);
    return () => window.removeEventListener('keydown', searchShortcut);
  }, [navigate, blockForMFA]);

  const initials = user?.email
    ? user.email.split('@')[0].slice(0, 2).toUpperCase()
    : '';

  return (
    <div className="app-shell" style={{ background: theme.bgBase, color: theme.heading }}>
      <a className="app-skip-link" href="#main-content" onClick={event => {
        const main = document.getElementById('main-content');
        if (!main) return;
        event.preventDefault();
        main.focus();
        main.scrollIntoView({ block: 'start' });
      }}>Skip to main content</a>
      <SignInModal initialMode={authMode} returnTo={returnTo} isOpen={showSignIn} onClose={() => setShowSignIn(false)} />
      {hasVerifiedFactors && needsMFA && checkedSession === session && <MFAChallenge key={user?.id} onSuccess={() => setMfaVersion(value => value + 1)} />}
      <Sidebar isOpen={isSidebarOpen} setIsOpen={setIsSidebarOpen} />

      <header className="app-topbar">
        <div className="app-topbar-inner reference-shell">
          <Link to="/" className="app-brand" aria-label="HailMary home">
            <span>HailMary.</span>
            <small>LEARNING / RESOURCE SYSTEM</small>
          </Link>

          <nav className="topnav-links" aria-label="Primary navigation">
            {ALL_NAV_ITEMS.filter(item => primaryNavigation.includes(item.key)).map(item => {
              const active = item.key==='learn'
                ? location.pathname==='/learn'||location.pathname.startsWith('/learn/enrollments/')
                : item.path==='/'?location.pathname==='/' : location.pathname===item.path||location.pathname.startsWith(`${item.path}/`);
              return (
                <NavLink
                  key={item.key}
                  to={item.path}
                  end={item.path === '/'||item.key==='learn'}
                  aria-current={active ? 'page' : undefined}
                  className={`topnav-link${active ? ' active' : ''}`}
                >
                  {item.key==='learn'?'Courses':item.key==='learning-planner'?'Planner':item.key==='engineering-career'?'Career':item.label}
                </NavLink>
              );
            })}
          </nav>

          <div className="app-topbar-actions">
            <Link to="/learn" className="mobile-courses-link" aria-label="Explore courses">Courses</Link>
            <button
              type="button"
              className="menu-pill"
              onClick={() => setIsSidebarOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={isSidebarOpen}
              aria-label="Open navigation menu"
            >
              <Menu size={14} aria-hidden="true" />
              <span className="menu-label">Menu</span>
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={toggleMode}
              aria-label={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {mode === 'dark' ? <Sun size={15} aria-hidden="true" /> : <Moon size={15} aria-hidden="true" />}
            </button>
            {user ? (
              <span className="app-avatar" aria-label={`Signed in as ${user.email ?? 'user'}`} title={user.email ?? undefined}>
                {initials}
              </span>
            ) : (
              <button type="button" className="reference-outline app-signin" onClick={() => requestAuth()}>
                Sign in
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="app-content-scroll">
      <main id="main-content" tabIndex={-1} className="app-main">
        <ApiConnectionNotice key={`connection:${user?.id ?? 'guest'}`} ownerId={user?.id ?? null} />
        {user && !blockForMFA && <SessionRecovery key={`sessions:${user.id}`} user={user} />}
        {blockForMFA ? (
          <div className="mfa-waiting">
            <p className="reference-label">Checking two-factor authentication</p>
            {mfaError && <StatusMessage tone="error" message={mfaError} action={<button type="button" className="reference-outline p-3" onClick={() => setMfaVersion(value => value + 1)}>Retry</button>} />}
          </div>
        ) : children}
      </main>
      <footer className="app-footer">
        <span>PROJECT HAIL MARY · PUBLIC RESOURCE CATALOG</span>
        <nav aria-label="Legal"><Link to="/legal/terms" className="underline mr-4">Terms of Service</Link><Link to="/legal/privacy" className="underline">Privacy Notice</Link></nav>
      </footer>
      </div>
    </div>
  );
};

export default AppLayout;
