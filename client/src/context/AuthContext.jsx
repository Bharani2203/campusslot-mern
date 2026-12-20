import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api/authApi';

const AuthContext = createContext(null);
const TOKEN_KEY = 'cs_token';
const USER_KEY = 'cs_user';

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return null;
    try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null'); }
    catch { return null; }
  });
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setUser(null);
  }, []);

  useEffect(() => {
    let active = true;
    const onAuthCleared = () => setUser(null);
    window.addEventListener('cs:auth-cleared', onAuthCleared);
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setLoading(false);
    } else {
      authApi.me()
        .then(({ user: currentUser }) => {
          if (!active) return;
          localStorage.setItem(USER_KEY, JSON.stringify(currentUser));
          setUser(currentUser);
        })
        .catch(() => { if (active) clearSession(); })
        .finally(() => { if (active) setLoading(false); });
    }
    return () => {
      active = false;
      window.removeEventListener('cs:auth-cleared', onAuthCleared);
    };
  }, [clearSession]);

  const saveSession = (session) => {
    localStorage.setItem(TOKEN_KEY, session.token);
    localStorage.setItem(USER_KEY, JSON.stringify(session.user));
    setUser(session.user);
    return session.user;
  };

  const login = async (email, password) => saveSession(await authApi.login({ email, password }));
  const register = async (data) => saveSession(await authApi.register(data));
  const updateUser = (updatedUser) => {
    localStorage.setItem(USER_KEY, JSON.stringify(updatedUser));
    setUser(updatedUser);
    return updatedUser;
  };
  const logout = () => {
    clearSession();
    window.location.assign('/login');
  };

  const value = useMemo(() => ({
    user,
    token: localStorage.getItem(TOKEN_KEY),
    isAdmin: user?.role === 'admin',
    isLabStaff: user?.role === 'lab_staff',
    loading,
    login,
    register,
    updateUser,
    logout,
  }), [user, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
