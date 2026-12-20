'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { apiClient } from '@/lib/api/client';
import { formatDate } from '@/lib/utils';
import { PanelAntecedentes, SeccionesAntecedentes, seccionesAntecedentes, type BloqueAntecedentes } from './SeccionesAntecedentes';

type Publicados = {
  bloques: BloqueAntecedentes[];
  firmados: Array<{ id: string; fecha: string; especialidad: string; datos: Record<string, string> }>;
};

function EtiquetaEspecialidad({ especialidad }: { especialidad: string | null }) {
  return <span className="inline-flex max-w-full wrap-break-word rounded-full bg-primary-100 px-2 py-0.5 text-xs font-semibold text-primary-800">{especialidad || 'Especialidad no registrada'}</span>;
}

function AntecedentesFirmados({ bloques, firmados }: Publicados) {
  const [indice, setIndice] = useState(0);
  const porCampo = new Map<string, Array<{ id: string; fecha: string; especialidad: string; valor: string }>>();
  for (const { id, fecha, especialidad, datos } of firmados) {
    for (const [clave, valor] of Object.entries(datos)) {
      if (!valor.trim()) continue;
      const entrada = { id, fecha, especialidad, valor };
      const registros = porCampo.get(clave);
      if (registros) registros.push(entrada);
      else porCampo.set(clave, [entrada]);
    }
  }

  const { titulo, modulos } = seccionesAntecedentes[indice];
  const ids = modulos.flatMap((modulo) => modulo === 'medicos' ? [modulo, 'vocales'] : [modulo]);
  const porModulo = new Map(bloques.map((bloque) => [bloque.modulo, bloque]));
  const grupos = ids.flatMap((modulo) => {
    const bloque = porModulo.get(`evaluacion_especializada_${modulo}`);
    if (!bloque) return [];
    const campos = Object.entries(bloque.campos).filter(([clave]) => porCampo.has(clave));
    return campos.length ? [{ ...bloque, campos }] : [];
  });

  return (
    <div className="space-y-4">
      <SeccionesAntecedentes etiqueta="Secciones de antecedentes publicados" indice={indice} seleccionar={setIndice} />
      <PanelAntecedentes titulo={titulo}>
        {!grupos.length && <p className="text-sm text-neutral-600">No hay antecedentes publicados en esta sección.</p>}
        {grupos.map((grupo) => (
          <div key={grupo.modulo} className="min-w-0 overflow-hidden rounded-lg border border-primary-200/60 bg-white/60">
            {ids.length > 1 && <h5 className="bg-primary-100/60 px-3 py-2 text-sm font-medium text-primary-900 sm:px-4">{grupo.titulo}</h5>}
            <dl className="divide-y divide-neutral-100 px-3 text-sm sm:px-4">
              {grupo.campos.map(([clave, etiqueta]) => (
                <div key={clave} className="py-2">
                  <dt className="text-base font-semibold text-neutral-900">{etiqueta}:</dt>
                  <dd className="ml-1 mt-1 border-l-2 border-primary-200 pl-3 text-sm text-neutral-700">
                    <ul className="space-y-1">
                      {porCampo.get(clave)?.map(({ id, fecha, especialidad, valor }) => (
                        <li key={id} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <EtiquetaEspecialidad especialidad={especialidad} />
                          <span className="min-w-0 whitespace-pre-wrap wrap-break-word">{valor}</span>
                          <time dateTime={fecha} className="text-xs text-neutral-600">{formatDate(fecha)}</time>
                        </li>
                      ))}
                    </ul>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </PanelAntecedentes>
    </div>
  );
}

export function AntecedentesVisualizacion({ pacienteId, firmada }: { pacienteId?: string | null; firmada: boolean }) {
  const [resultado, setResultado] = useState<{ pacienteId: string; registro: Publicados | null }>();
  const [intento, setIntento] = useState(0);
  const actual = resultado?.pacienteId === pacienteId ? resultado : undefined;

  useEffect(() => {
    if (!pacienteId) return;
    const controller = new AbortController();
    apiClient<Publicados>(`/hce/paciente/${encodeURIComponent(pacienteId)}/antecedentes-visualizacion`, { cache: 'no-store', signal: controller.signal })
      .then((registro) => { if (!controller.signal.aborted) setResultado({ pacienteId, registro }); })
      .catch(() => { if (!controller.signal.aborted) setResultado({ pacienteId, registro: null }); });
    return () => controller.abort();
  }, [pacienteId, firmada, intento]);

  if (!pacienteId || !actual) return <p role="status" className="text-sm text-neutral-600">Cargando antecedentes…</p>;
  if (!actual.registro) return (
    <div className="space-y-2">
      <p role="alert" className="text-sm text-neutral-700">No se pudieron cargar los antecedentes.</p>
      <Button type="button" variant="outline" onClick={() => { setResultado(undefined); setIntento((valor) => valor + 1); }}>Reintentar</Button>
    </div>
  );

  return <AntecedentesFirmados {...actual.registro} />;
}
