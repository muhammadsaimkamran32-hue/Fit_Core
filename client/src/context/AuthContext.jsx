import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import * as userApi from '../services/authService';
import * as adminApi from '../services/adminAuthService';

export const AuthContext = createContext(null);
export const AdminAuthContext = createContext(null);

// Dono areas ka session logic same hai => ek hi hook: app khulte hi /me se check karta hai ke cookie valid hai ya nahi
function useSession(area, api) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await api.me();
      setUser(data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => {
    const on = (e) => e.detail?.area === area && setUser(null); // session expire => auto logout UI
    window.addEventListener('auth:expired', on);
    return () => window.removeEventListener('auth:expired', on);
  }, [area]);

  return { user, setUser, loading, refresh };
}

export function AuthProvider({ children }) {
  const s = useSession('user', userApi);
  const value = useMemo(
    () => ({
      user: s.user, loading: s.loading, setUser: s.setUser, refresh: s.refresh,
      login: async (body) => { const d = await userApi.login(body); s.setUser(d.user); return d.user; },
      register: async (fd) => { const d = await userApi.register(fd); s.setUser(d.user); return d.user; },
      logout: async () => { try { await userApi.logout(); } finally { s.setUser(null); } },
    }),
    [s.user, s.loading]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function AdminAuthProvider({ children }) {
  const s = useSession('admin', adminApi);
  const value = useMemo(
    () => ({
      user: s.user, loading: s.loading,
      refresh: s.refresh, setUser: s.setUser, // My Account page profile / photo badalne par topbar update kare
      // UI ke liye permission check (asli check hamesha server par hota hai)
      can: (module, level = 'view') => {
        if (!s.user) return false;
        if (s.user.role === 'owner') return true;
        const p = s.user.permissions?.[module];
        return level === 'edit' ? !!p?.edit : !!(p?.view || p?.edit);
      },
      // Admin login 2 step ka hai: pehle password (OTP email jati hai), phir OTP verify hone par hi session banta hai
      startLogin: (body) => adminApi.login(body),
      verifyOtp: async (body) => { const d = await adminApi.verifyOtp(body); s.setUser(d.user); return d.user; },
      resendOtp: (body) => adminApi.resendOtp(body),
      logout: async () => { try { await adminApi.logout(); } finally { s.setUser(null); } },
    }),
    [s.user, s.loading]
  );
  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}