'use client';

import { useState } from 'react';
import { useCarga } from '@/hooks/useCarga';
import { registrosApi } from '@/lib/api/auditoria.api';
import { Paginacion } from './Paginacion';
import { TablaRegistros } from './TablaRegistros';

const LIMITE = 50;

/** Cambios de la ficha de un paciente o de una cuenta; en las cuentas, también lo que hizo esa persona. */
export function HistorialPersona({ personaId, esCuenta = false }: { personaId: string; esCuenta?: boolean }) {
  const [hechas, setHechas] = useState(false);
  const [pagina, setPagina] = useState(1);
  const { datos, error, recargar } = useCarga(`auditoria-persona:${personaId}:${hechas}:${pagina}`,
    (senal) => registrosApi.listar({ [hechas ? 'usuarioId' : 'personaId']: personaId, pagina, limite: LIMITE }, senal));

  return (
    <section aria-label="Registro de cambios">
      {esCuenta && (
        <div role="group" aria-label="Qué cambios ver" className="flex flex-wrap gap-2 border-b border-neutral-100 p-3">
          {[['Cambios sobre esta persona', false], ['Lo que hizo esta persona', true]].map(([texto, valor]) => (
            <button key={String(valor)} type="button" aria-pressed={hechas === valor}
              onClick={() => { setHechas(valor as boolean); setPagina(1); }}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${hechas === valor ? 'bg-primary-800 text-white' : 'text-neutral-700 hover:bg-neutral-100'}`}>
              {texto}
            </button>
          ))}
        </div>
      )}
      {error ? (
        <p role="alert" className="p-4 text-sm">No se pudo cargar el registro de cambios. <button type="button" onClick={recargar} className="font-semibold text-primary-800 underline">Reintentar</button></p>
      ) : !datos ? <p role="status" className="p-4 text-sm text-neutral-700">Consultando el registro…</p> : (
        <>
          <TablaRegistros eventos={datos.items} vacio="No hay cambios registrados." />
          <Paginacion pagina={pagina} limite={LIMITE} total={datos.total} onCambiar={setPagina} />
        </>
      )}
    </section>
  );
}
