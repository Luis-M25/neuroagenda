'use client';

import { useId, useRef, useState } from 'react';
import { EllipsisVertical } from 'lucide-react';
import { cn } from '@/lib/utils';

const foco = 'focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-800';
export const accionTabla = cn('min-h-8 gap-1 border-neutral-500 px-1.5 text-neutral-800', foco);
export const enlaceAccionTabla = cn('inline-flex items-center rounded-lg border bg-white py-1 text-xs font-medium hover:bg-neutral-50', accionTabla);

export interface OpcionAccion {
  etiqueta: string;
  onClick: () => void;
  peligrosa?: boolean;
}

export function MasAccionesTabla({ opciones }: { opciones: OpcionAccion[] }) {
  const [abierto, setAbierto] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);
  const id = useId();

  function cerrar() {
    setAbierto(false);
    boton.current?.focus();
  }

  if (opciones.length === 0) return null;

  return (
    <div className="relative"
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setAbierto(false); }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !abierto) return;
        event.stopPropagation();
        cerrar();
      }}
    >
      <button ref={boton} type="button" aria-label="Más acciones" aria-expanded={abierto}
        aria-controls={abierto ? id : undefined} onClick={() => setAbierto((actual) => !actual)} className={enlaceAccionTabla}>
        <EllipsisVertical size={13} aria-hidden="true" /> Más
      </button>
      {abierto && (
        <div id={id} className="absolute right-0 top-full z-20 mt-1 min-w-40 rounded-lg border border-neutral-200 bg-white p-1 text-left shadow-lg">
          {opciones.map(({ etiqueta, onClick, peligrosa }) => (
            <button key={etiqueta} type="button" onClick={() => { cerrar(); onClick(); }}
              className={cn('block min-h-9 w-full rounded-md px-2.5 py-1.5 text-left text-sm hover:bg-neutral-100', peligrosa && 'text-danger-700', foco)}>
              {etiqueta}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
