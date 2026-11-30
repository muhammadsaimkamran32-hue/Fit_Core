import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useToast } from './ToastContext';
import { getDisplay, setDisplay } from '../services/preferenceService';

export const THEMES = ['dark', 'light', 'system'];
export const UNIT_SYSTEMS = ['metric', 'imperial'];
const KEY = 'ft-display'; // localStorage cache: page load par bina flash ke theme lagane ke liye
const DEFAULTS = { units: 'metric', theme: 'dark' };

const clean = (p = {}) => ({
  units: UNIT_SYSTEMS.includes(p.units) ? p.units : DEFAULTS.units,
  theme: THEMES.includes(p.theme) ? p.theme : DEFAULTS.theme,
});
const readCache = () => { try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch { return { ...DEFAULTS }; } };
const writeCache = (p) => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* private mode */ } };

const PreferencesContext = createContext({ ...DEFAULTS, ready: false, update: async () => {} });
export const usePreferences = () => useContext(PreferencesContext);

// Display preferences (units + theme): server se load hoti hain, change par optimistic save
export function PreferencesProvider({ children }) {
  const { user } = useAuth();
  const toast = useToast();
  const [prefs, setPrefs] = useState(readCache);
  const [ready, setReady] = useState(false);
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  const userId = user?.id || user?._id;
  useEffect(() => {
    if (!userId) { setReady(false); return undefined; }
    let alive = true;
    getDisplay()
      .then((d) => { if (!alive) return; const next = clean(d); setPrefs(next); writeCache(next); })
      .catch(() => {})
      .finally(() => { if (alive) setReady(true); });
    return () => { alive = false; };
  }, [userId]);

  const update = useCallback(async (patch) => {
    const before = prefsRef.current;
    const next = clean({ ...before, ...patch });
    setPrefs(next);
    writeCache(next);
    try {
      await setDisplay(patch);
    } catch (e) {
      setPrefs(before); // save fail => purani value wapas
      writeCache(before);
      toast.error(e.message || 'Could not save your settings');
    }
  }, [toast]);

  const value = useMemo(() => ({ ...prefs, ready, update }), [prefs, ready, update]);
  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}