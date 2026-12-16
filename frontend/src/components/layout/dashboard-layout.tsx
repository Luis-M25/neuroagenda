'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { Sidebar } from './sidebar';
import { NotificationBell } from './notification-bell';
import { useAuth } from '@/lib/auth-context';
import { ROUTES } from '@/lib/routes';

import { PageSkeleton } from '@/components/ui/skeleton';

const contentClass = 'mx-auto w-full max-w-[100rem] min-w-0 px-3 pb-4 pt-4 sm:px-6 sm:pb-6 sm:pt-5 lg:pt-6 xl:px-8';
/** Barra superior (móvil y tableta): aloja el botón de menú y las notificaciones sin tapar el contenido. */
const barraClass = 'sticky top-0 z-30 flex h-14 shrink-0 items-center justify-end border-b border-neutral-100 bg-white/90 px-3 backdrop-blur-sm sm:px-6 lg:hidden';

/** En escritorio la campana va en el menú lateral; se monta una sola vez para no duplicar la conexión de avisos. */
const ESCRITORIO = '(min-width: 1024px)';
function useEscritorio() {
  const consulta = () => (typeof window.matchMedia === 'function' ? window.matchMedia(ESCRITORIO) : null);
  return useSyncExternalStore(
    (avisar) => { const media = consulta(); media?.addEventListener('change', avisar); return () => media?.removeEventListener('change', avisar); },
    () => consulta()?.matches ?? false,
    () => false,
  );
}

interface DashboardLayoutProps {
  children: React.ReactNode;
  allowedRoles?: string[];
}

export function DashboardLayout({ children, allowedRoles }: DashboardLayoutProps) {
  const router = useRouter();
  const { loading, user } = useAuth();
  const escritorio = useEscritorio();
  const hasAccess = !!user && (!allowedRoles ||
    allowedRoles.some((role) => user.rol === role || user.roles?.includes(role)));

  useEffect(() => {
    if (!loading && !hasAccess) router.replace(user ? '/' : ROUTES.login);
  }, [router, loading, hasAccess, user]);

  if (loading || !hasAccess) {
    return (
      <div className="min-h-dvh flex bg-surface">
        <div className="hidden lg:block w-60 shrink-0 border-r border-neutral-100 bg-white p-4 space-y-4">
          <div className="h-10 bg-neutral-100 rounded-lg animate-pulse" />
          <div className="space-y-2 pt-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-8 bg-neutral-100/70 rounded-lg animate-pulse" />
            ))}
          </div>
        </div>
        <main className="flex-1 min-w-0">
          <div className={barraClass} />
          <div className={contentClass}><PageSkeleton /></div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-dvh flex bg-surface">
      <Sidebar campana={escritorio ? <NotificationBell alinear="izquierda" /> : undefined} />
      <main className="flex-1 flex flex-col min-w-0">
        {!escritorio && <header className={barraClass}>
          <NotificationBell />
        </header>}
        <div key={user.id} className={`flex-1 ${contentClass}`}>{children}</div>
      </main>
    </div>
  );
}
