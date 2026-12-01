import type { User } from '@/types/auth';

interface Session {
  accessToken: string | null;
  user: User | null;
}

const emptySession: Session = { accessToken: null, user: null };
let session = emptySession;
let generation = 0;
let localCookieQueue = Promise.resolve();
const listeners = new Set<() => void>();

export const getSession = () => session;
export const getServerSession = () => emptySession;
export const getSessionGeneration = () => generation;

export function subscribeToSession(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function updateSession(update: Partial<Session>) {
  session = { ...session, ...update };
  listeners.forEach((listener) => listener());
}

export function removeLegacySession() {
  try {
    window.localStorage.removeItem('accessToken');
    window.localStorage.removeItem('user');
  } catch {
    // El almacenamiento puede estar deshabilitado; la sesión no depende de él.
  }
}

export function replaceSession(next: Session = emptySession) {
  generation += 1;
  removeLegacySession();
  updateSession(next);
}

export async function withRefreshCookieLock<T>(operation: () => Promise<T>): Promise<T> {
  // Las pestañas comparten la cookie, aunque cada una tenga su propio access token.
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks;
  if (locks) return locks.request('neuroagenda:refresh-cookie', operation);
  const result = localCookieQueue.then(operation);
  localCookieQueue = result.then(() => {}, () => {});
  return result;
}
