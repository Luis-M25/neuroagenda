import type { ReactNode } from 'react';
import type { RegionExamen } from '@/types/examen-fisico';

/** Lectura del examen físico: la usan la atención, el historial y el detalle de administración. */
export function ListaExamenFisico({ regiones, acciones }: {
  regiones: RegionExamen[];
  acciones?: (fila: RegionExamen) => ReactNode;
}) {
  return (
    <ul className="space-y-2">
      {regiones.map((fila) => (
        <li key={fila.region} className="rounded-lg border bg-white p-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-neutral-900">{fila.region}</span>
            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${fila.conPatologia === null
              ? 'bg-neutral-100 text-neutral-700' : fila.conPatologia ? 'bg-danger-50 text-danger-700' : 'bg-success-50 text-success-700'}`}>
              {fila.conPatologia === null ? 'Sin calificar' : fila.conPatologia ? 'Con patología' : 'Sin patología'}
            </span>
            {acciones && <span className="ml-auto flex gap-2">{acciones(fila)}</span>}
          </div>
          {fila.descripcion && <p className="mt-1 whitespace-pre-wrap wrap-anywhere text-neutral-700">{fila.descripcion}</p>}
        </li>
      ))}
    </ul>
  );
}
