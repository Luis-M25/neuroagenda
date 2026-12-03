'use client';

import { useId, useState, type ReactNode } from 'react';
import { ChevronDown, ClipboardList } from 'lucide-react';
import { cn } from '@/lib/utils';

export function SeccionHce({ titulo, children, defaultCollapsed, hidden, keepMounted, deferMount, orden, id, descripcion, icono, encabezado }: {
  titulo: string;
  children: ReactNode;
  defaultCollapsed?: boolean;
  hidden?: boolean;
  keepMounted?: boolean;
  deferMount?: boolean;
  orden?: number;
  id?: string;
  descripcion?: string;
  icono?: ReactNode;
  encabezado?: 'lectura' | 'escritura';
}) {
  const [collapsed, setCollapsed] = useState(!!defaultCollapsed);
  const [abiertaAlgunaVez, setAbiertaAlgunaVez] = useState(!defaultCollapsed);
  const panelId = useId();
  if (hidden) return null;
  const partes = /^(\d+)\. (.+)$/.exec(titulo);

  return (
    <section id={id} data-orden={orden ?? 999} className="hce-seccion scroll-mt-24 shadow-sm" style={{ order: orden ?? 0 }}>
      <h3>
        <button type="button" aria-label={titulo} aria-expanded={!collapsed} aria-controls={panelId}
          onClick={() => { setAbiertaAlgunaVez(true); setCollapsed((prev) => !prev); }}
          className={cn('flex min-h-12 w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-sm text-neutral-900 hover:bg-primary-50/60 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-700 sm:px-4',
            encabezado === 'lectura' && 'border-l-4 border-neutral-500 bg-neutral-100 hover:bg-neutral-200',
            encabezado === 'escritura' && 'border-l-4 border-primary-600 bg-primary-100 hover:bg-primary-200')}>
          <span className="flex min-w-0 items-center gap-3">
            {partes && <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-100 text-sm font-bold text-primary-800">{partes[1]}<span className="sr-only">. </span></span>}
            <span aria-hidden="true" className="shrink-0 text-primary-700">{icono ?? <ClipboardList size={20} />}</span>
            <span><span className="block font-semibold">{partes?.[2] ?? titulo}</span>{descripcion && <span aria-hidden="true" className="block text-xs text-neutral-600">{descripcion}</span>}</span>
          </span>
          <ChevronDown aria-hidden="true" size={18} className={cn('shrink-0 text-primary-800 motion-safe:transition-transform', !collapsed && 'rotate-180')} />
        </button>
      </h3>
      <div id={panelId} hidden={collapsed} className="hce-contenido">{(!collapsed || (keepMounted && (!deferMount || abiertaAlgunaVez))) && children}</div>
    </section>
  );
}
