import Link from 'next/link';
import type { ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ROUTES } from '@/lib/routes';

interface PaginaAdminCompactaProps {
  titulo: string;
  descripcion: string;
  accion?: { etiqueta: string; onClick: () => void; deshabilitada?: boolean };
  children: ReactNode;
}

export function PaginaAdminCompacta({ titulo, descripcion, accion, children }: PaginaAdminCompactaProps) {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-3">
      <div className="space-y-1.5">
        <nav aria-label="Ruta de navegación" className="flex min-h-5 items-center gap-2 text-xs">
          <Link href={ROUTES.admin.dashboard} className="rounded font-medium text-primary-900 hover:underline">Inicio</Link>
          <span aria-hidden="true" className="text-neutral-600">/</span>
          <span aria-current="page" className="text-neutral-800">{titulo}</span>
        </nav>
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-neutral-900 sm:text-2xl">{titulo}</h1>
            <p className="mt-0.5 text-sm text-neutral-600">{descripcion}</p>
          </div>
          {accion && (
            <Button type="button" onClick={accion.onClick} disabled={accion.deshabilitada} icon={<Plus size={16} aria-hidden="true" />}
              className="min-h-11 bg-primary-800 hover:bg-primary-900 sm:min-h-8 sm:py-1">
              {accion.etiqueta}
            </Button>
          )}
        </header>
      </div>
      {children}
    </div>
  );
}
