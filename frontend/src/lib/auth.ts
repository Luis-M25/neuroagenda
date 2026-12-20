import { ApiError, authApi, apiClient, getAccessToken } from './api-client';
import { refreshSession } from './api/client';
import { getSession, replaceSession, updateSession, withRefreshCookieLock } from './session';
import type { User } from '@/types/auth';

export type { User };

export function getUser(): User | null {
  return getSession().user;
}

export function setUser(user: User) {
  updateSession({ user });
}

export async function login(email: string, password: string) {
  return withRefreshCookieLock(async () => {
    const data = await authApi.login(email, password);
    replaceSession({ accessToken: data.accessToken, user: data.user });
    return data;
  });
}

export async function logout() {
  const close = () => withRefreshCookieLock(async () => {
    await apiClient('/auth/logout', { method: 'POST' });
    replaceSession();
  });
  try {
    try {
      await close();
    } catch (error) {
      if (!(error instanceof ApiError) || error.data.statusCode !== 401 || !await refreshSession()) throw error;
      await close();
    }
  } catch {
    // También se limpia la sesión local cuando el servidor no responde.
    replaceSession();
  }
}

export function isAuthenticated(): boolean {
  return !!getAccessToken();
}

export async function restoreSession() {
  return isAuthenticated() || await refreshSession();
}

export function hasPermission(permiso: string): boolean {
  const user = getUser();
  if (!user) return false;
  const roles = new Set([...(user.roles ?? []), ...(user.rol ? [user.rol] : [])]);
  if (roles.has('ADMIN') || roles.has('ADMISION_PRINCIPAL')) return true;
  if (Array.isArray(user.permisos)) {
    // El backend entrega permisos de rol en snake_case y la UI usa camelCase.
    const snakeCase = permiso
      .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
      .replace(/([A-Z]+)([A-Z][a-z])/g, '$1_$2')
      .toLowerCase();
    if (user.permisos.includes(permiso) || user.permisos.includes(snakeCase)) return true;
  }
  if (user.administracion?.permisos && typeof user.administracion.permisos === 'object') {
    return (user.administracion.permisos as Record<string, boolean>)[permiso] === true;
  }
  return false;
}

export function hasRole(role: string): boolean {
  const user = getUser();
  if (!user) return false;
  if (Array.isArray(user.roles) && user.roles.includes(role)) return true;
  return user.rol === role;
}
