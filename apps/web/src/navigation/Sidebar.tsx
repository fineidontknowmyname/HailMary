import { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { X, Sun, Moon } from 'lucide-react';
import { NavLink, useLocation } from 'react-router-dom';
import { NAV_GROUPS, ALL_NAV_ITEMS } from './navConfig';
import { useAppTheme } from '../lib/ThemeProvider';
import { useModalFocusTrap } from '../hooks/useModalFocusTrap';

interface SidebarProps {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
}

export const Sidebar = ({ isOpen, setIsOpen }: SidebarProps) => {
  const { theme, mode, toggleMode } = useAppTheme();
  const location = useLocation();
  const drawerRef = useModalFocusTrap<HTMLDivElement>(isOpen);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, setIsOpen]);

  const numberOf = (key: string) =>
    String(ALL_NAV_ITEMS.findIndex(item => item.key === key) + 1).padStart(2, '0');

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.button
            type="button"
            className="reference-drawer-backdrop"
            aria-label="Close navigation menu"
            onClick={() => setIsOpen(false)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? .01 : .4 }}
          />
          <motion.div
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="menu-drawer-title"
            tabIndex={-1}
            className="reference-menu-drawer"
            style={{ background: theme.bgBase, borderColor: theme.cardBorder }}
            initial={{ x: '102%' }}
            animate={{ x: 0 }}
            exit={{ x: '102%' }}
            transition={{ duration: reduceMotion ? .01 : .7, ease: [.16, 1, .3, 1] }}
          >
            <header className="reference-drawer-head">
              <div>
                <span className="reference-label">[ Navigation ]</span>
                <h2 id="menu-drawer-title">Menu</h2>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setIsOpen(false)}
                aria-label="Close navigation menu"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </header>

            <nav className="reference-menu-nav" aria-label="All navigation">
              {NAV_GROUPS.map((group, groupIndex) => (
                <section key={group.heading ?? `primary-${groupIndex}`} className="reference-menu-group">
                  {group.heading && <h3 className="reference-label">[ {group.heading} ]</h3>}
                  {group.items.map(item => {
                    const active = item.path === '/'
                      ? location.pathname === '/'
                      : location.pathname === item.path || location.pathname.startsWith(`${item.path}/`);
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.key}
                        to={item.path}
                        end={item.path === '/'}
                        onClick={() => setIsOpen(false)}
                        aria-current={active ? 'page' : undefined}
                        className={`reference-menu-link${active ? ' active' : ''}`}
                      >
                        <span className="reference-menu-number">{numberOf(item.key)}</span>
                        <Icon size={17} aria-hidden="true" />
                        <span>{item.label}</span>
                      </NavLink>
                    );
                  })}
                </section>
              ))}
            </nav>

            <footer className="reference-menu-footer">
              <button type="button" className="reference-outline" onClick={toggleMode}>
                {mode === 'dark' ? <Sun size={14} aria-hidden="true" /> : <Moon size={14} aria-hidden="true" />}
                {mode === 'dark' ? 'Light theme' : 'Dark theme'}
              </button>
            </footer>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default Sidebar;
