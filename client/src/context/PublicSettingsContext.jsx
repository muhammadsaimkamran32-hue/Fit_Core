import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getPublicSettings } from '../services/publicSettingsService';

export const PUBLIC_DEFAULTS = {
  general: { appName: 'FitTrack', supportEmail: '' },
  maintenance: { active: false, upcoming: false, title: '', message: '', startsAt: null, endsAt: null },
  registration: { open: true, message: '' },
  banner: null,
  features: { aiCoach: true, aiFoodScanner: true, aiWorkoutScanner: true },
};

const Ctx = createContext({ settings: PUBLIC_DEFAULTS, loaded: false, refresh: async () => {}, now: () => Date.now() });
export const usePublicSettings = () => useContext(Ctx);
export const useFeature = (flag) => usePublicSettings().settings.features[flag] !== false;

// Login se pehle bhi: maintenance, banner, sign-up status, feature flags. Normal mein 45s, maintenance mein 10s par khud refresh.
export function PublicSettingsProvider({ children }) {
  const [settings, setSettings] = useState(PUBLIC_DEFAULTS);
  const [loaded, setLoaded] = useState(false);
  const skew = useRef(0); // server time - client time (countdown sahi rahe)

  const refresh = useCallback(async () => {
    try {
      const d = await getPublicSettings();
      skew.current = new Date(d.serverTime).getTime() - Date.now();
      setSettings(d);
    } catch { /* server na mile to purani settings rehti hain */ } finally { setLoaded(true); }
  }, []);
  const now = useCallback(() => Date.now() + skew.current, []);

  const active = settings.maintenance.active;
  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, active ? 10000 : 45000);
    const onVisible = () => { if (document.visibilityState === 'visible') refresh(); };
    window.addEventListener('app:maintenance', refresh); // apiClient ko 503 MAINTENANCE mila
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      window.removeEventListener('app:maintenance', refresh);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refresh, active]);

  const value = useMemo(() => ({ settings, loaded, refresh, now }), [settings, loaded, refresh, now]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}