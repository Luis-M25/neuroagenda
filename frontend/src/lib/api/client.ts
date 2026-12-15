import type { LoginResponse } from '@/types/auth';
import {
  getSession, getSessionGeneration, replaceSession, updateSession, withRefreshCookieLock,
} from '../session';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api/v1';
const SESION_EXPIRADA = 'La sesión ha caducado. Vuelve a iniciar sesión.';

export function setTokens(access: string) {
  replaceSession({ accessToken: access, user: null });
}

export function clearTokens() {
  replaceSession();
}

export function getAccessToken() {
  return getSession().accessToken;
}

let inflightRefresh: { generation: number; promise: Promise<boolean> } | null = null;

export async function refreshSession(rejectedToken = getAccessToken()): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const generation = getSessionGeneration();
  if (inflightRefresh?.generation === generation) return inflightRefresh.promise;
  if (getAccessToken() && getAccessToken() !== rejectedToken) return true;
  const promise = withRefreshCookieLock(async () => {
    if (generation !== getSessionGeneration()) return false;
    try {
      const res = await fetch(`${API_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!res.ok) return false;
      const data: LoginResponse = await res.json();
      if (generation !== getSessionGeneration() || !data.accessToken || !data.user?.id) return false;
      const currentUser = getSession().user;
      if (currentUser && currentUser.id !== data.user.id) return false;
      updateSession({ accessToken: data.accessToken, user: data.user });
      return true;
    } catch {
      return false;
    }
  }).catch(() => false);
  inflightRefresh = { generation, promise };
  try {
    return await promise;
  } finally {
    if (inflightRefresh?.promise === promise) inflightRefresh = null;
  }
}

export class ApiError extends Error {
  data: any;
  constructor(data: any) {
    const isProduction = process.env.NODE_ENV === 'production';
    const isClientError = data.statusCode && data.statusCode >= 400 && data.statusCode < 500;
    const message = isProduction && !isClientError
      ? 'Error inesperado del servidor'
      : (data.message || `Error ${data.statusCode || 500}`);
    super(message);
    this.name = 'ApiError';
    this.data = data;
  }
}

const BACKOFF_DELAYS = [300, 800, 2000];
const RETRYABLE_STATUSES = new Set([500, 502, 503, 504]);
const RETRYABLE_5XX_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function shouldSkipRefresh(endpoint: string): boolean {
  const path = endpoint.split('?')[0];
  return ['/auth/login', '/auth/refresh', '/auth/logout'].some((suffix) => path.endsWith(suffix));
}

async function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function stripAuthHeaders(incoming: Record<string, string>): Record<string, string> {
  const cleaned: Record<string, string> = {};
  for (const [key, val] of Object.entries(incoming)) {
    if (key.toLowerCase() !== 'authorization') {
      cleaned[key] = val;
    }
  }
  return cleaned;
}

export async function authenticatedFetch(endpoint: string, options: RequestInit = {}): Promise<Response> {
  const url = endpoint.startsWith('http') ? endpoint : `${API_URL}${endpoint}`;
  const callerHeaders = stripAuthHeaders((options.headers as Record<string, string>) || {});
  const headers: Record<string, string> = {
    ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
    ...callerHeaders,
  };

  const generation = getSessionGeneration();
  const token = getAccessToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let res = await fetch(url, { ...options, headers, credentials: 'include' });
  if (generation !== getSessionGeneration()) throw new Error(SESION_EXPIRADA);

  if (res.status === 401 && !shouldSkipRefresh(endpoint)) {
    const refreshed = await refreshSession(token);
    if (generation !== getSessionGeneration()) throw new Error(SESION_EXPIRADA);
    if (refreshed) {
      headers['Authorization'] = `Bearer ${getAccessToken()}`;
      res = await fetch(url, { ...options, headers, credentials: 'include' });
    } else {
      clearTokens();
      throw new Error(SESION_EXPIRADA);
    }
  }
  if (generation !== getSessionGeneration()) throw new Error(SESION_EXPIRADA);
  return res;
}

export async function apiClient<T = unknown>(
  endpoint: string,
  options: RequestInit = {},
  retryCount = 0,
): Promise<T> {
  const generation = getSessionGeneration();
  const res = await authenticatedFetch(endpoint, options);

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({ message: 'Error desconocido' }));
    const retryAfter = Number(res.headers?.get('Retry-After'));
    const retryAfterSegundos = typeof errorBody?.retryAfterSegundos === 'number'
      ? errorBody.retryAfterSegundos
      : Number.isFinite(retryAfter) && retryAfter > 0
        ? retryAfter
        : undefined;

    if (
      RETRYABLE_STATUSES.has(res.status) &&
      RETRYABLE_5XX_METHODS.has((options.method || 'GET').toUpperCase()) &&
      retryCount < BACKOFF_DELAYS.length
    ) {
      await sleep(BACKOFF_DELAYS[retryCount]);
      if (generation !== getSessionGeneration()) throw new Error(SESION_EXPIRADA);
      return apiClient<T>(endpoint, options, retryCount + 1);
    }

    throw new ApiError({
      ...errorBody,
      statusCode: res.status,
      ...(retryAfterSegundos !== undefined ? { retryAfterSegundos } : {}),
    });
  }

  const text = await res.text();
  if (generation !== getSessionGeneration()) throw new Error(SESION_EXPIRADA);
  if (!text) return null as T;
  return JSON.parse(text) as T;
}
