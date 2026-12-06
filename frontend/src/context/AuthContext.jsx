// Who is logged in? Shared with every component through React Context.
//
//   const { user, login, logout } = useAuth();
//
// The JWT lives in localStorage so a page refresh keeps you logged in.
// On startup we call GET /auth/me to check the stored token is still valid.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import api, { TOKEN_KEY, unwrap } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_KEY)));

  const loadMe = useCallback(async () => {
    const me = unwrap(await api.get('/auth/me'));
    setUser(me);
    return me;
  }, []);

  // 1. On first load: restore the session from the saved token
  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return;
    loadMe()
      .catch(() => localStorage.removeItem(TOKEN_KEY))
      .finally(() => setLoading(false));
  }, [loadMe]);

  // 2. The API client fires this when the backend says 401 (expired/deactivated)
  useEffect(() => {
    const onLogout = (e) => {
      setUser(null);
      toast.error(e.detail || 'Your session has ended. Please log in again.', { id: 'session' });
    };
    window.addEventListener('auth:logout', onLogout);
    return () => window.removeEventListener('auth:logout', onLogout);
  }, []);

  const saveSession = useCallback(
    async ({ token }) => {
      localStorage.setItem(TOKEN_KEY, token);
      return loadMe(); // full profile (incl. patient/doctor details)
    },
    [loadMe]
  );

  const login = useCallback(
    async (email, password) => saveSession(unwrap(await api.post('/auth/login', { email, password }))),
    [saveSession]
  );

  const register = useCallback(
    async (form) => saveSession(unwrap(await api.post('/auth/register', form))),
    [saveSession]
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      /* logging out locally is what matters */
    }
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  }, []);

  // After a password change the server invalidates old tokens and sends a
  // new one for this tab - store it so the user stays logged in here.
  const replaceToken = useCallback((token) => localStorage.setItem(TOKEN_KEY, token), []);

  const value = useMemo(
    () => ({ user, loading, login, register, logout, refreshUser: loadMe, replaceToken }),
    [user, loading, login, register, logout, loadMe, replaceToken]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
