'use client';

import { useId, type ReactNode } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { limiteTexto } from '@/components/forms/limites-texto';
import { cn } from '@/lib/utils';

export const etiquetaFiltro = 'text-sm font-medium text-neutral-700 sm:text-xs';
export const campoFiltro = cn('flex min-w-0 flex-col gap-1', etiquetaFiltro);
export const focoFiltro = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-800';
export const controlFiltro = cn(
  'h-11 w-full min-w-0 rounded-lg border border-neutral-500 bg-white px-2 text-base font-normal text-neutral-900 sm:h-8 sm:text-sm',
  'disabled:border-neutral-200 disabled:bg-neutral-50 disabled:text-neutral-600', focoFiltro,
);
const limiteBusqueda = limiteTexto({ type: 'search' });

export function PanelFiltrosCompacto({ children, onFiltrar }: { children: ReactNode; onFiltrar?: () => void }) {
  const id = useId();
  return (
    <details open className="group rounded-xl border border-neutral-200 bg-white p-3 shadow-sm [container-type:inline-size] sm:px-4 sm:py-2">
      <summary id={id} className={cn(
        'flex min-h-7 w-fit cursor-pointer list-none items-center gap-1.5 rounded text-sm font-semibold text-neutral-900 sm:min-h-6 [&::-webkit-details-marker]:hidden', focoFiltro,
      )}>
        <ChevronDown size={15} aria-hidden="true" className="-rotate-90 group-open:rotate-0" />
        Filtros de búsqueda
      </summary>
      <form aria-labelledby={id} className="mt-1.5 space-y-2" onSubmit={(event) => { event.preventDefault(); onFiltrar?.(); }}>
        {children}
      </form>
    </details>
  );
}

interface FiltroControlProps {
  etiqueta: string;
  value: string;
  onChange: (value: string) => void;
}

export function BuscarFiltro({ etiqueta, value, onChange, placeholder, className }: FiltroControlProps & {
  placeholder: string;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cn(campoFiltro, className)}>
      <label htmlFor={id}>{etiqueta}</label>
      <span className="relative">
        <Search aria-hidden="true" size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-600" />
        <input id={id} type="search" value={value} onChange={(event) => onChange(event.target.value)}
          maxLength={limiteBusqueda} placeholder={placeholder} className={cn(controlFiltro, 'block pl-8')} />
      </span>
    </div>
  );
}

export function SelectorFiltro({ etiqueta, value, onChange, children, disabled }: FiltroControlProps & {
  children: ReactNode;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className={campoFiltro}>
      <label htmlFor={id}>{etiqueta}</label>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)} disabled={disabled} className={controlFiltro}>
        {children}
      </select>
    </div>
  );
}
