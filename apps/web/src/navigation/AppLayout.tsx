import React, { useEffect, useState, useCallback } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, Moon, Sun } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { ALL_NAV_ITEMS } from './navConfig';
import { useAuth } from '../auth/useAuth';
import { MFAChallenge } from '../components/MFAChallenge';
import { SignInModal } from '../components/SignInModal';
import { supabase } from '../lib/supabase';
import { FONT_DISPLAY } from '../lib/theme';
import { useAppTheme } from '../lib/ThemeProvider';
import { ApiConnectionNotice } from '../components/ApiConnectionNotice';
import { SessionRecovery } from '../components/SessionRecovery';

interface AppLayoutProps {
  children: React.ReactNode;
}

const primaryNavigation = ['dashboard', 'path', 'missions', 'incubator', 'tutorials'];

export const AppLayout: React.FC<AppLayoutProps> = ({ children }) => {
  const { session, user } = useAuth();
  const { theme, mode, toggleMode } = useAppTheme();
  const location = useLocation();
  const [needsMFA, setNeedsMFA] = useState(false);
  const [showSignIn, setShowSignIn] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const openModal = useCallback(() => setShowSignIn(true), []);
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
    let isMounted = true;

    async function checkAAL() {
      if (session?.user) {
        const sessionAal = (session as { aal?: string }).aal;
        const hasFactors = session.user.factors && session.user.factors.length > 0;

        if (sessionAal && hasFactors && sessionAal === 'aal1') {
          if (isMounted) setNeedsMFA(true);
          return;
        }

        const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        if (!error && data) {
          if (hasFactors && data.currentLevel === 'aal1') {
            if (isMounted) setNeedsMFA(true);
          } else if (isMounted) {
            setNeedsMFA(false);
          }
        }
      } else if (isMounted) {
        setNeedsMFA(false);
      }
    }

    checkAAL();
    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      checkAAL();
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [session]);

  const initials = user?.email
    ? user.email.split('@')[0].slice(0, 2).toUpperCase()
    : '';

  return (
    <div className="app-shell" style={{ background: theme.bgBase, color: theme.heading }}>
      <SignInModal isOpen={showSignIn} onClose={() => setShowSignIn(false)} />
      {needsMFA && <MFAChallenge onSuccess={() => setNeedsMFA(false)} />}
      <Sidebar isOpen={isSidebarOpen} setIsOpen={setIsSidebarOpen} />

      <header className="app-topbar">
        <div className="app-topbar-inner reference-shell">
          <Link to="/" className="app-brand" aria-label="HailMary home">
            <span style={{ fontFamily: FONT_DISPLAY }}>HailMary.</span>
            <small>LEARNING / RESOURCE SYSTEM</small>
          </Link>

          <nav className="topnav-links" aria-label="Primary navigation">
            {ALL_NAV_ITEMS.filter(item => primaryNavigation.includes(item.key)).map(item => {
              const number = String(ALL_NAV_ITEMS.findIndex(navItem => navItem.key === item.key) + 1).padStart(2, '0');
              const active = item.path === '/'
                ? location.pathname === '/'
                : location.pathname === item.path || location.pathname.startsWith(`${item.path}/`);
              return (
                <NavLink
                  key={item.key}
                  to={item.path}
                  end={item.path === '/'}
                  aria-current={active ? 'page' : undefined}
                  className={({ isActive }) => `topnav-link${isActive ? ' active' : ''}`}
                >
                  {number} / {item.label}
                </NavLink>
              );
            })}
          </nav>

          <div className="app-topbar-actions">
            <button
              type="button"
              className="menu-pill"
              onClick={() => setIsSidebarOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={isSidebarOpen}
              aria-label="Open navigation menu"
            >
              <Menu size={14} aria-hidden="true" />
              MENU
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
              <button type="button" className="reference-outline app-signin" onClick={() => setShowSignIn(true)}>
                Sign in
              </button>
            )}
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="app-main">
        <ApiConnectionNotice key={user?.id ?? 'guest'} ownerId={user?.id ?? null} />
        {user && !needsMFA && <SessionRecovery key={user.id} user={user} />}
        {needsMFA ? (
          <div className="mfa-waiting">
            <p className="reference-label">Awaiting two-factor authentication</p>
          </div>
        ) : children}
      </main>
      <footer className="app-footer">
        <span>PROJECT HAIL MARY · ALL INTEL IS FREE</span>
        <span>BUILT FOR SERIOUS DEVELOPERS</span>
      </footer>
    </div>
  );
};

export default AppLayout;
