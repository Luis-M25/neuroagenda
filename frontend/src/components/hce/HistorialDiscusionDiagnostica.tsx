'use client';

import { useEffect, useState } from 'react';
import { apiClient } from '@/lib/api/client';
import { formatDate } from '@/lib/utils';

type Discusion = { consultaId: string; texto: string; fecha: string; especialidad: string };

export function HistorialDiscusionDiagnostica({ pacienteId, consultaId }: { pacienteId: string; consultaId: string | null }) {
  const [discusiones, setDiscusiones] = useState<Discusion[]>([]);
  const [error, setError] = useState(false);
  useEffect(() => {
    const controlador = new AbortController();
    apiClient<Discusion[]>(`/hce/paciente/${pacienteId}/discusiones-diagnosticas`, { signal: controlador.signal })
      .then((datos) => { if (!controlador.signal.aborted) setDiscusiones(datos); })
      .catch(() => { if (!controlador.signal.aborted) setError(true); });
    return () => controlador.abort();
  }, [pacienteId]);

  const anteriores = discusiones.filter((discusion) => discusion.consultaId !== consultaId);
  if (error) return <p role="status" className="text-xs text-neutral-600">No se pudo cargar el historial de discusión diagnóstica.</p>;
  if (anteriores.length === 0) return null;
  return (
    <div className="space-y-1 border-t border-neutral-200 pt-2">
      <h4 className="hce-subtitulo">Discusión diagnóstica compartida · consultas anteriores</h4>
      <ul className="divide-y divide-neutral-200">
        {anteriores.map((discusion) => (
          <li key={discusion.consultaId} className="py-1.5">
            <p className="text-xs text-neutral-600">{formatDate(discusion.fecha)} · {discusion.especialidad}</p>
            <p className="whitespace-pre-wrap wrap-break-word text-sm text-neutral-800">{discusion.texto}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
