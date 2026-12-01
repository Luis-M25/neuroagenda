'use client';

import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { hasPermission, login, logout, restoreSession } from './auth';
import { getServerSession, getSession, removeLegacySession, subscribeToSession } from './session';

const AuthLoadingContext = createContext<boolean | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    removeLegacySession();
    void restoreSession().finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  return <AuthLoadingContext.Provider value={loading}>{children}</AuthLoadingContext.Provider>;
}

export function useAuth() {
  const loading = useContext(AuthLoadingContext);
  const { user, accessToken } = useSyncExternalStore(subscribeToSession, getSession, getServerSession);
  if (loading === undefined) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return { user, accessToken, loading, isAuthenticated: !!accessToken, login, logout, hasPermission };
}
