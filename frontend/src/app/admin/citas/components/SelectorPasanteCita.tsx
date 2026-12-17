'use client';

import { useId } from 'react';
import { useCarga } from '@/hooks/useCarga';
import { pasantesApi } from '@/lib/api/pasantes.api';
import { Button } from '@/components/ui/button';
import { nombreVisible } from '@/lib/nombres-persona';

export function SelectorPasanteCita({ especialistaId, pasanteId, onSeleccionar, ocupado }: {
  especialistaId: string;
  pasanteId?: string;
  onSeleccionar: (id: string) => void;
  ocupado: boolean;
}) {
  const id = useId();
  const { datos: pasantes = [], cargando, error, recargar } = useCarga(especialistaId,
    (signal) => pasantesApi.listar(especialistaId, signal));

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-neutral-800">Quién atenderá estas citas</label>
      <select id={id} value={pasanteId ?? ''} disabled={cargando || ocupado} aria-describedby={`${id}-ayuda`}
        onChange={(e) => onSeleccionar(e.target.value)}
        className="min-h-10 w-full rounded-lg border border-neutral-300 bg-white px-3 text-sm focus-visible:ring-2 focus-visible:ring-primary-500">
        <option value="">Especialista titular</option>
        {pasanteId && !pasantes.some((p) => p.id === pasanteId) && (
          <option value={pasanteId} disabled>Pasante no disponible</option>
        )}
        {pasantes.map((pasante) => <option key={pasante.id} value={pasante.id}>{nombreVisible(pasante)}</option>)}
      </select>
      <p id={`${id}-ayuda`} className="text-xs text-neutral-600">
        {cargando ? 'Cargando pasantes…' : !error && pasantes.length === 0 ? 'No hay pasantes activos para este especialista.'
          : 'Si cambia quién atiende, seleccione de nuevo los turnos de este especialista.'}
      </p>
      {error && <div className="flex flex-wrap items-center gap-2">
        <p role="alert" className="text-sm text-danger-700">{error.message}</p>
        <Button size="sm" variant="outline" onClick={recargar}>Reintentar</Button>
      </div>}
    </div>
  );
}
