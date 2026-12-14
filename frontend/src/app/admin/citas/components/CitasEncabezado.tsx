import Link from 'next/link';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ROUTES } from '@/lib/routes';

export function CitasEncabezado({ onNuevaCita }: { onNuevaCita: () => void }) {
  return (
    <div className="space-y-1.5">
      <nav aria-label="Ruta de navegación" className="flex min-h-5 items-center gap-2 text-xs">
        <Link href={ROUTES.admin.dashboard} className="rounded font-medium text-primary-900 hover:underline">Inicio</Link>
        <span aria-hidden="true" className="text-neutral-600">/</span>
        <span aria-current="page" className="text-neutral-800">Citas</span>
      </nav>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-neutral-900 sm:text-2xl">Citas</h1>
          <p className="mt-0.5 text-sm text-neutral-600">Gestión y control de citas médicas</p>
        </div>
        <Button type="button" onClick={onNuevaCita} icon={<Plus size={16} />}
          className="min-h-11 bg-primary-800 hover:bg-primary-900 sm:min-h-8 sm:py-1">
          Nueva cita
        </Button>
      </header>
    </div>
  );
}
