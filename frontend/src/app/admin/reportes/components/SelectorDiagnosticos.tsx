import { useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import type { FilaDiagnostico } from '@/types/diagnosticos-analitica';
import { campoAnalitica, normalizarTexto, numero, secundario, sistemaLabel, superficie } from './analitica.utils';

const etiqueta = (fila: FilaDiagnostico) => `${sistemaLabel(fila.sistema)} ${fila.codigo} · ${fila.nombre}`;

/** Lista desplegable con búsqueda para elegir qué diagnósticos se reflejan en los gráficos. Sin selección = todos. */
export function SelectorDiagnosticos({ opciones, seleccion, onChange }: {
  opciones: FilaDiagnostico[]; seleccion: string[]; onChange: (seleccion: string[]) => void;
}) {
  const [buscar, setBuscar] = useState('');
  const elegidos = new Set(seleccion);
  const texto = normalizarTexto(buscar);
  const visibles = opciones.filter((fila) => normalizarTexto(etiqueta(fila)).includes(texto));
  const alternar = (id: string) => onChange(elegidos.has(id) ? seleccion.filter((actual) => actual !== id) : [...seleccion, id]);
  const resumen = seleccion.length === 0 ? 'Todos los diagnósticos'
    : seleccion.length === 1 ? '1 diagnóstico elegido' : `${numero.format(seleccion.length)} diagnósticos elegidos`;

  return (
    <div className="min-w-0 space-y-2">
      <details className="relative">
        <summary className={`${campoAnalitica} flex cursor-pointer list-none items-center justify-between gap-2 [&::-webkit-details-marker]:hidden`}>
          <span className="truncate">{resumen}</span><ChevronDown size={14} aria-hidden="true" />
        </summary>
        <div className={`absolute left-0 z-20 mt-1 w-full min-w-72 space-y-2 rounded-lg border p-2 shadow-md sm:w-[28rem] ${superficie}`}>
          <input type="search" aria-label="Buscar diagnóstico" placeholder="Buscar por código o nombre" value={buscar}
            maxLength={120} className={campoAnalitica} onChange={(event) => setBuscar(event.target.value)} />
          <div className="flex items-center justify-between text-xs">
            <span className={secundario}>{numero.format(visibles.length)} de {numero.format(opciones.length)} diagnósticos</span>
            {seleccion.length > 0 && <button type="button" className="text-primary-800 hover:underline dark:text-primary-200"
              onClick={() => onChange([])}>Quitar selección</button>}
          </div>
          <ul className="max-h-64 space-y-0.5 overflow-y-auto">
            {visibles.map((fila) => <li key={fila.id}>
              <label className="flex cursor-pointer items-start gap-2 rounded px-1.5 py-1 text-sm hover:bg-slate-50 dark:hover:bg-slate-800">
                <input type="checkbox" className="mt-0.5 accent-primary-700" checked={elegidos.has(fila.id)} onChange={() => alternar(fila.id)} />
                <span className="min-w-0 grow">
                  <span className={`mr-1.5 font-mono text-xs font-semibold ${secundario}`}>{sistemaLabel(fila.sistema)} {fila.codigo}</span>{fila.nombre}
                </span>
                <span className={`shrink-0 text-xs tabular-nums ${secundario}`}>{numero.format(fila.pacientes)}</span>
              </label>
            </li>)}
            {!visibles.length && <li className={`px-1.5 py-2 text-sm ${secundario}`}>Ningún diagnóstico coincide con la búsqueda.</li>}
          </ul>
        </div>
      </details>
      {seleccion.length > 0 && <ul aria-label="Diagnósticos elegidos" className="flex flex-wrap gap-1.5">
        {opciones.filter((fila) => elegidos.has(fila.id)).map((fila) => <li key={fila.id} className="min-w-0">
          <button type="button" aria-label={`Quitar ${etiqueta(fila)}`} onClick={() => alternar(fila.id)}
            className="inline-flex max-w-full items-center gap-1 rounded-md border border-primary-200 px-2 py-0.5 text-left text-xs text-primary-900 hover:bg-primary-50 dark:border-slate-600 dark:text-primary-200 dark:hover:bg-slate-800">
            <span className="min-w-0 truncate">{etiqueta(fila)}</span><X size={13} className="shrink-0" aria-hidden="true" />
          </button>
        </li>)}
      </ul>}
    </div>
  );
}

type Sistema = 'CIE10' | 'DSM5';
const sistemas: Array<[string, Sistema | undefined]> = [['Todos', undefined], ['CIE-10', 'CIE10'], ['DSM-5', 'DSM5']];

/** Botones Todos / CIE-10 / DSM-5: aplican el cambio al pulsarlos. `fijo` bloquea los sistemas distintos al indicado. */
export function BotonesSistema({ valor, onChange, fijo, etiqueta: titulo = 'Sistema diagnóstico' }: {
  valor?: Sistema; onChange: (sistema?: Sistema) => void; fijo?: Sistema; etiqueta?: string;
}) {
  return (
    <fieldset aria-label={titulo} className="inline-flex min-w-0 flex-wrap gap-1">
      {sistemas.map(([label, sistema]) => {
        const bloqueado = Boolean(fijo) && sistema !== fijo;
        return <button type="button" key={label} aria-pressed={valor === sistema} disabled={bloqueado}
          title={bloqueado ? `Los filtros generales limitan el reporte a ${sistemaLabel(fijo ?? '')}` : undefined}
          className={`min-h-7 rounded-md px-3 py-1 text-xs font-medium focus-visible:ring-2 focus-visible:ring-primary-500 disabled:cursor-not-allowed disabled:opacity-40 sm:min-w-[72px] ${valor === sistema ? 'bg-primary-800 text-white' : `bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 ${secundario}`}`}
          onClick={() => onChange(sistema)}>{label}</button>;
      })}
    </fieldset>
  );
}
