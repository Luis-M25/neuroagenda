import { useState } from 'react';
import type { FilaDiagnostico } from '@/types/diagnosticos-analitica';
import { campoAnalitica, normalizarTexto, numero, secundario, sistemaLabel, superficie } from './analitica.utils';

/** Tabla lateral con casillas: los diagnósticos marcados filtran Resumen, Demografía y Registros. Sin marcar = todos. */
export function PanelDiagnosticos({ opciones, seleccion, onChange, cargando }: {
  opciones: FilaDiagnostico[]; seleccion: string[]; onChange: (seleccion: string[]) => void; cargando: boolean;
}) {
  const [buscar, setBuscar] = useState('');
  const [abiertos, setAbiertos] = useState<Set<string>>(() => new Set());
  const verDescripcion = (id: string) => setAbiertos((actual) => {
    const siguiente = new Set(actual);
    if (siguiente.has(id)) siguiente.delete(id); else siguiente.add(id);
    return siguiente;
  });
  const elegidos = new Set(seleccion);
  const texto = normalizarTexto(buscar);
  const visibles = opciones.filter((fila) => normalizarTexto(`${sistemaLabel(fila.sistema)} ${fila.codigo} ${fila.nombre}`).includes(texto));
  const alternar = (id: string) => onChange(elegidos.has(id) ? seleccion.filter((actual) => actual !== id) : [...seleccion, id]);
  const todosVisibles = visibles.length > 0 && visibles.every(({ id }) => elegidos.has(id));

  return (
    <aside aria-label="Diagnósticos del reporte" className={`flex min-w-0 flex-col rounded-lg border lg:order-2 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] ${superficie}`}>
      <div className="space-y-2 border-b border-neutral-200 p-3 dark:border-neutral-700">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold">Diagnósticos</h3>
          <span className={`text-xs ${secundario}`}>
            {seleccion.length ? `${numero.format(seleccion.length)} ${seleccion.length === 1 ? 'elegido' : 'elegidos'}` : 'Todos'}
          </span>
        </div>
        <input type="search" aria-label="Buscar diagnóstico" placeholder="Buscar por código o nombre" value={buscar} maxLength={120}
          className={campoAnalitica} onChange={(event) => setBuscar(event.target.value)} />
        <p className={`text-xs ${secundario}`}>Marque uno o varios para filtrar las tres pestañas. Sin marcar se incluyen todos.</p>
        {seleccion.length > 0 && <button type="button" onClick={() => onChange([])}
          className="text-xs font-medium text-primary-800 hover:underline focus-visible:ring-2 focus-visible:ring-primary-500 dark:text-primary-200">
          Quitar selección e incluir todos
        </button>}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto" aria-busy={cargando}>
        {visibles.length ? (
          <table className="w-full text-sm">
            <caption className="sr-only">Diagnósticos disponibles para filtrar</caption>
            <thead className="sticky top-0 z-10 bg-neutral-50 text-left text-xs dark:bg-neutral-800">
              <tr>
                <th scope="col" className="w-8 px-3 py-2">
                  <input type="checkbox" aria-label="Marcar todos los diagnósticos visibles" className="accent-primary-700" checked={todosVisibles}
                    onChange={() => onChange(todosVisibles
                      ? seleccion.filter((id) => !visibles.some((fila) => fila.id === id))
                      : Array.from(new Set([...seleccion, ...visibles.map(({ id }) => id)])))} />
                </th>
                <th scope="col" className="px-1 py-2">Código</th>
                <th scope="col" className="px-3 py-2 text-right" title="Pacientes con el diagnóstico">Pac.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-700">
              {visibles.map((fila) => {
                const etiqueta = `${sistemaLabel(fila.sistema)} ${fila.codigo} · ${fila.nombre}`;
                return (
                  <tr key={fila.id} className={elegidos.has(fila.id) ? 'bg-primary-50 dark:bg-neutral-800' : 'hover:bg-neutral-50 dark:hover:bg-neutral-800'}>
                    <td className="px-3 py-1.5 align-top">
                      <input id={`diag-${fila.id}`} type="checkbox" aria-label={etiqueta} className="mt-0.5 accent-primary-700"
                        checked={elegidos.has(fila.id)} onChange={() => alternar(fila.id)} />
                    </td>
                    <td className="px-1 py-1.5">
                      <label htmlFor={`diag-${fila.id}`} title={fila.nombre}
                        className={`block cursor-pointer font-mono text-xs font-semibold ${fila.sistema === 'DSM5' ? 'text-violet-700 dark:text-violet-300' : 'text-primary-800 dark:text-primary-200'}`}>
                        {sistemaLabel(fila.sistema)} {fila.codigo}
                      </label>
                      <button type="button" aria-expanded={abiertos.has(fila.id)} aria-controls={`desc-${fila.id}`}
                        className={`text-[11px] underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-primary-500 ${secundario}`}
                        onClick={() => verDescripcion(fila.id)}>
                        {abiertos.has(fila.id) ? 'Ocultar descripción' : 'Ver descripción'}
                      </button>
                      {abiertos.has(fila.id) && <p id={`desc-${fila.id}`} className="mt-0.5 wrap-break-word text-xs">{fila.nombre}</p>}
                    </td>
                    <td className={`px-3 py-1.5 text-right align-top tabular-nums ${secundario}`}>{numero.format(fila.pacientes)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <p className={`p-3 text-sm ${secundario}`}>
            {cargando ? 'Cargando diagnósticos…' : opciones.length ? 'Ningún diagnóstico coincide con la búsqueda.' : 'No hay diagnósticos en el período.'}
          </p>
        )}
      </div>
    </aside>
  );
}

type Sistema = 'CIE10' | 'DSM5';
const sistemas: Array<[string, Sistema | undefined]> = [['Todos', undefined], ['CIE-10', 'CIE10'], ['DSM-5', 'DSM5']];

/** Botones Todos / CIE-10 / DSM-5: aplican el cambio al pulsarlos. */
export function BotonesSistema({ valor, onChange }: { valor?: Sistema; onChange: (sistema?: Sistema) => void }) {
  return (
    <fieldset aria-label="Sistema diagnóstico" className="inline-flex min-w-0 flex-wrap gap-1">
      {sistemas.map(([label, sistema]) => (
        <button type="button" key={label} aria-pressed={valor === sistema} onClick={() => onChange(sistema)}
          className={`min-h-7 rounded-md px-3 py-1 text-xs font-medium focus-visible:ring-2 focus-visible:ring-primary-500 sm:min-w-[72px] ${valor === sistema ? 'bg-primary-800 text-white' : `bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 ${secundario}`}`}>
          {label}
        </button>
      ))}
    </fieldset>
  );
}
