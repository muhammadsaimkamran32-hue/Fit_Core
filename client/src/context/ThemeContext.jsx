import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { usePreferences } from './PreferencesContext';

const META_COLOR = { dark: '#04090B', light: '#F4FAF8' };
const ThemeContext = createContext({ theme: 'dark', resolved: 'dark', setTheme: () => {} });
export const useTheme = () => useContext(ThemeContext);

const darkQuery = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null);

// theme: 'dark' | 'light' | 'system'   resolved: asal lagne wali theme ('dark' | 'light')
export function ThemeProvider({ children }) {
  const { theme, update } = usePreferences();
  const { user, loading } = useAuth();
  const [systemDark, setSystemDark] = useState(() => darkQuery()?.matches ?? true);

  useEffect(() => {
    const mq = darkQuery();
    if (!mq) return undefined;
    const on = (e) => setSystemDark(e.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  // Logout / landing / login pages hamesha dark; user ki theme sirf login ke baad
  const loggedOut = !loading && !user;
  const resolved = loggedOut ? 'dark' : theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;

  // Render ke dauran set karte hain (AreaScope jaisa) taake charts naye theme ke colors padhen
  if (document.documentElement.dataset.theme !== resolved) document.documentElement.dataset.theme = resolved;

  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META_COLOR[resolved]);
  }, [resolved]);

  const value = useMemo(() => ({ theme, resolved, setTheme: (t) => update({ theme: t }) }), [theme, resolved, update]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}