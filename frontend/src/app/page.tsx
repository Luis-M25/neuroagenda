'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { ROUTES } from '@/lib/routes';

export default function HomePage() {
  const router = useRouter();
  const { loading, user } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace(ROUTES.login);
      return;
    }

    if (user.rol === 'ESPECIALISTA') {
      router.replace(ROUTES.especialista.dashboard);
    } else if (user?.rol === 'PORTERO') {
      router.replace(ROUTES.portero.root);
    } else if (user?.rol === 'AUDITOR') {
      router.replace(ROUTES.auditor.dashboard);
    } else if (user?.rol === 'ENFERMERO') {
      router.replace('/enfermero');
    } else {
      router.replace(ROUTES.admin.dashboard);
    }
  }, [router, loading, user]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600" />
    </div>
  );
}
