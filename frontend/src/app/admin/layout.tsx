'use client';

import { usePathname } from 'next/navigation';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { rolesDeRuta } from '@/lib/acceso-rutas';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const ruta = usePathname() ?? '/admin';
  return <DashboardLayout allowedRoles={rolesDeRuta(ruta)}>{children}</DashboardLayout>;
}
