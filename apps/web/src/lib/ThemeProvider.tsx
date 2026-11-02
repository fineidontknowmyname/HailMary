import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { DARK_THEME, LIGHT_THEME, type AppTheme } from './theme';

const STORAGE_KEY = 'hailmary:theme';

interface ThemeContextValue {
  mode: 'light' | 'dark';
  theme: AppTheme;
  toggleMode: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function getInitialMode(): 'light' | 'dark' {
  let mode: 'light' | 'dark' = 'dark';
  if (typeof window !== 'undefined') {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored === 'light' || stored === 'dark') {
        mode = stored;
      } else {
        mode = window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
      }
    } catch {
      console.warn('Theme preference storage is unavailable; using the system preference.');
      mode = window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    }
    document.documentElement.classList.toggle('dark', mode === 'dark');
  }
  return mode;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<'light' | 'dark'>(getInitialMode);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', mode === 'dark');
    try {
      window.localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      console.warn('Theme preference could not be saved; the selected theme remains active for this page load.');
    }
  }, [mode]);

  const theme = mode === 'dark' ? DARK_THEME : LIGHT_THEME;

  return (
    <ThemeContext.Provider
      value={{ mode, theme, toggleMode: () => setMode((m) => (m === 'dark' ? 'light' : 'dark')) }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useAppTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useAppTheme must be used within a ThemeProvider');
  return ctx;
}
